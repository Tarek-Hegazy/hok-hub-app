// src/lib/sessionTelemetry.ts
//
// تليمترية خفيفة للجلسة: صف واحد بيتكتب في نهاية الجلسة (خروج أو رجوع
// للخلفية) فيه عدّادات الطلبات والبايتات من trackedFetch.
//
// القواعد اللي بنمشي عليها:
// - **مفيش أي طلب زيادة على الفتحة**: مفيش قراءة ولا كتابة غير صف واحد في الآخر.
// - **مفيش بيانات شخصية**: لا user_id ولا IP ولا معرّف جهاز.
// - الفتحة الأولى (أول تشغيل على الجهاز) بتتعلم `is_first_run` عشان نقارن
//   استهلاك المستخدم الجديد بالفتحة العادية.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import { APP_VERSION } from "./appVersion";
import { getSessionCounters } from "./networkHealth";
import { supabase } from "./supabaseClient";

const FIRST_RUN_KEY = "hok-cache:session-first-run:v1";
/** الجلسات الأقصر من كده (فتح وقفل بسرعة) مش بتتسجل — ضوضاء مش بيانات. */
const MIN_DURATION_MS = 5000;

let startedAt = Date.now();
let isFirstRun = false;
let sent = false;

async function detectFirstRun(): Promise<boolean> {
  try {
    const seen = await AsyncStorage.getItem(FIRST_RUN_KEY);
    if (seen) return false;
    await AsyncStorage.setItem(FIRST_RUN_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/** بتتنادى مرة واحدة عند بداية التطبيق (من App.tsx). */
export function startSessionTelemetry(): void {
  startedAt = Date.now();
  sent = false;
  void detectFirstRun().then((first) => {
    isFirstRun = first;
  });
}

/**
 * بتتنادى عند خروج التطبيق للخلفية أو إغلاقه: بتكتب الصف مرة واحدة.
 * أي فشل هنا مش مهم وبيتبلع بهدوء — التليمترية مش بتوقف التطبيق.
 */
export async function flushSessionTelemetry(): Promise<void> {
  if (sent) return;
  const duration = Date.now() - startedAt;
  const counters = getSessionCounters();
  if (duration < MIN_DURATION_MS || counters.requests === 0) return;
  sent = true;
  try {
    await supabase.from("app_sessions").insert({
      is_first_run: isFirstRun,
      requests_count: counters.requests,
      bytes_in: counters.bytesIn,
      bytes_out: counters.bytesOut,
      images_bytes: counters.imagesBytes,
      duration_ms: duration,
      app_version: APP_VERSION,
      platform: Platform.OS,
    });
  } catch {
    // السيرفر مش متاح أو الجدول لسه مش موجود: بنسيبها، الجلسة الجاية هتتسجل.
  }
}
