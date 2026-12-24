// src/services/appUpdate.ts
//
// إعدادات التحديث:
// - app.latest_version: أعلى إصدار شافه أي مستخدم. التطبيق نفسه هو اللي بيسجله
//   (register_app_version) والدالة بتخزّن الأعلى بس، فمستحيل الرقم ينزل.
//   يعني الرقم ميرتفعش غير لما النسخة تبقى شغالة عند ناس فعلاً.
// - app.store_url: لينك صفحة المتجر (بيتكتب من اللوحة بعد النشر).
// - app.force_off: مفتاح طوارئ بس. الإجبار شغال افتراضيًا، ولو اتسجل "1"
//   المودال يبقى قابل للإغلاق.

import { supabase } from "../lib/supabaseClient";
import { APP_VERSION, HAS_NATIVE_VERSION } from "../lib/appVersion";
import { fetchAppSettings } from "./appSettings";

export const LATEST_VERSION_KEY = "app.latest_version";
export const STORE_URL_KEY = "app.store_url";
export const FORCE_OFF_KEY = "app.force_off";
/** المفتاح الحالي: "1" يعني التحديث إجباري. */
export const UPDATE_FORCED_KEY = "app.update_forced";

export interface AppRelease {
  version: string;
  storeUrl: string;
  /** الإجبار شغال إلا لو مفتاح الطوارئ متسجل. */
  forced: boolean;
}

/** بيسجل إصدار التطبيق الحالي. السيرفر بيحتفظ بالأعلى بس. */
export async function registerAppVersion(): Promise<void> {
  // التسجيل من النسخة المثبتة بس: على الويب مفيش نسخة مثبتة، فمفيش تسجيل —
  // يعني أوتا أو معاينة ويب مستحيل تحرّك الرقم المسجل.
  if (!HAS_NATIVE_VERSION) return;
  const { error } = await supabase.rpc("register_app_version", { p_version: APP_VERSION });
  if (error) {
    // الدالة لسه مش موجودة أو النت قطع: الفحص بيكمل بالرقم المسجل.
  }
}

export async function fetchLatestRelease(): Promise<AppRelease | null> {
  const settings = await fetchAppSettings([
    LATEST_VERSION_KEY,
    STORE_URL_KEY,
    UPDATE_FORCED_KEY,
    FORCE_OFF_KEY,
  ]);
  const version = (settings[LATEST_VERSION_KEY] ?? "").trim();
  if (!version) return null;
  // المفتاح الجديد app.update_forced هو المصدر: "1" إجباري، وأي حاجة تانية
  // اختياري. لو الصف مش موجود خالص بنرجع للمفتاح القديم app.force_off
  // (اللي معناه: الإجبار شغال إلا لو اتسجل "1").
  const forcedRaw = (settings[UPDATE_FORCED_KEY] ?? "").trim();
  const forced =
    forcedRaw !== ""
      ? forcedRaw === "1"
      : (settings[FORCE_OFF_KEY] ?? "").trim() !== "1";
  return {
    version,
    storeUrl: (settings[STORE_URL_KEY] ?? "").trim(),
    forced,
  };
}
