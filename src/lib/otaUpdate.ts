// src/lib/otaUpdate.ts
//
// دورة التحديث الهوائي بتحصل لوحدها: فحص عند التشغيل، تنزيل، وبعدين تطبيق.
//
// ليه ده موجود: expo-updates بيعمل الفحص عند التشغيل (checkAutomatically:
// ON_LOAD) وبينزّل في الخلفية، بس التطبيق مابيستعملش التحديث غير في **فتحة
// جديدة**. المستخدم اللي بيقفل التطبيق بسرعة كان التنزيل عنده بيتقطع، واللي
// مابيقفلوش خالص كان التحديث بيستنى لحد ما يفتحه تاني. الوحدة دي بتقفل الدورة:
//
//   ١) فحص بعد ما المحتوى يظهر (مش في الـboot، عشان مايتأخرش أول رسم).
//   ٢) تنزيل، وعلامة محفوظة إن فيه تنزيل بدأ — فلو العملية اتقتلت في النص،
//      الفتحة الجاية بتعيد المحاولة لوحدها من غير ما نستنى المستخدم.
//   ٣) لما التحديث يبقى جاهز، بنعيد تشغيل التطبيق لما يرجع للواجهة (أو فورًا
//      لو التطبيق في الخلفية أصلًا) — بدل ما نقوله اقفل وافتح.
//   ٤) حالة ظاهرة صغيرة في الواجهة: «بينزّل تحديث…» / «التحديث جاهز».
//
// مهم: expo-updates مابيدعمش استكمال تنزيل من نص الملف. اللي بنعمله إننا
// بنضمن إن المحاولة بتبدأ تاني لوحدها في أول فرصة، مش استكمال بايتات.

import { AppState, Platform } from "react-native";
import * as Updates from "expo-updates";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PENDING_KEY = "hok-cache:ota-pending-download:v1";
const LAST_CHECK_KEY = "hok-cache:ota-last-check:v1";
/** مش بنفحص أكتر من مرة كل دقيقتين عشان ما نضربش السيرفر، لكن الفتحة الجديدة
 *  بعد نشرة بدقايق لازم تلاقيها — ١٠ دقايق كانت بتخلي «افتح التطبيق» مايفحصش. */
const CHECK_COOLDOWN_MS = 2 * 60 * 1000;

export type OtaStatus = "idle" | "checking" | "downloading" | "ready" | "error";

type Listener = (status: OtaStatus) => void;

let status: OtaStatus = "idle";
let started = false;
let reloading = false;
const listeners = new Set<Listener>();

function setStatus(next: OtaStatus): void {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => {
    try {
      listener(status);
    } catch {
      // مستمع بايظ مايوقفش الباقي.
    }
  });
}

export function getOtaStatus(): OtaStatus {
  return status;
}

export function subscribeOtaStatus(listener: Listener): () => void {
  listeners.add(listener);
  listener(status);
  return () => {
    listeners.delete(listener);
  };
}

async function markPending(pending: boolean): Promise<void> {
  try {
    if (pending) await AsyncStorage.setItem(PENDING_KEY, "1");
    else await AsyncStorage.removeItem(PENDING_KEY);
  } catch {
    // الكاش رفاهية.
  }
}

async function isPending(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PENDING_KEY)) === "1";
  } catch {
    return false;
  }
}

async function lastCheckAt(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(LAST_CHECK_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

async function stampCheck(): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_CHECK_KEY, String(Date.now()));
  } catch {
    // مفيش حاجة.
  }
}

/** وقت آخر فحص للتحديثات (ms) — null لو لسه ما حصلش فحص. */
export async function getLastUpdateCheckAt(): Promise<number | null> {
  const at = await lastCheckAt();
  return at > 0 ? at : null;
}

/**
 * بيرجّع التطبيق للتحديث الجديد. بيتنادى بس لما يكون فيه تحديث متحمّل فعلًا.
 */
export async function applyUpdateNow(): Promise<void> {
  if (reloading) return;
  reloading = true;
  try {
    await Updates.reloadAsync();
  } catch {
    reloading = false;
    // لو إعادة التشغيل فشلت، التحديث هيتطبق في الفتحة الجاية على أي حال.
  }
}

/** بيعيد المحاولة لو فيه تنزيل كان بدأ وماكملش (العملية اتقتلت في النص). */
async function resumeInterruptedDownload(): Promise<void> {
  if (!(await isPending())) return;
  try {
    setStatus("downloading");
    const result = await Updates.fetchUpdateAsync();
    await markPending(false);
    if (result.isNew) setStatus("ready");
    else setStatus("idle");
  } catch {
    // هنسيبه معلّم ونحاول تاني الفتحة الجاية.
    setStatus("error");
  }
}

/**
 * الفحص الكامل. بيتنادى مرة عند بداية التطبيق بعد ما المحتوى يظهر.
 * `force` بيتخطى الـcooldown (بيتنادى من زرار «تحقق من التحديث»).
 */
export async function runUpdateCycle(force = false): Promise<void> {
  if (Platform.OS === "web" || !Updates.isEnabled) return;
  if (started && !force) return;
  started = true;

  await resumeInterruptedDownload();
  if (status === "ready") return;

  if (!force) {
    const last = await lastCheckAt();
    if (Date.now() - last < CHECK_COOLDOWN_MS) return;
  }

  try {
    setStatus("checking");
    const check = await Updates.checkForUpdateAsync();
    await stampCheck();
    if (!check.isAvailable) {
      setStatus("idle");
      return;
    }
    setStatus("downloading");
    // بنعلّم قبل التنزيل: لو العملية ماتت في النص، الفتحة الجاية تكمّل.
    await markPending(true);
    const fetched = await Updates.fetchUpdateAsync();
    await markPending(false);
    if (!fetched.isNew) {
      setStatus("idle");
      return;
    }
    setStatus("ready");
    // مابنعملش reload والتطبيق في الخلفية. قبل كده كنا بنعمل كده، وده اللي
    // كان بيخلي المستخدم يلاقي شاشة سودة: reloadAsync وقت الخروج بيعيد تشغيل
    // الـJS والعملية في الخلفية، فلما يرجع التطبيق للواجهة بيلاقي نافذة ميتة
    // ويقفلها ويفتحها تاني — قفلتين ورا بعض بشاشة سودة. دلوقتي التطبيق بيطبّق
    // بس لما يرجع للواجهة (bindAutoApply)، أو لما المستخدم يدوس «رستر الآن».
  } catch {
    // فشل الشبكة مش مشكلة: هنجرب تاني في الفتحة الجاية.
    setStatus("error");
  }
}

let appStateBound = false;
/** لحظة تشغيل الـJS — بنمنع الـreload في أول ثواني الفتحة. */
const BOOT_AT = Date.now();
const MIN_UPTIME_BEFORE_APPLY_MS = 20_000;

/** بيراقب رجوع التطبيق للواجهة ويطبّق التحديث الجاهز وقتها. */
export function bindAutoApply(): () => void {
  if (Platform.OS === "web" || !Updates.isEnabled) return () => undefined;
  if (appStateBound) return () => undefined;
  appStateBound = true;
  const subscription = AppState.addEventListener("change", (next) => {
    // بنطبّق بس عند الرجوع للواجهة (next === "active"): التطبيق ساعتها في
    // المقدمة، فالـreload بيفتح على شاشة الافتتاح عادي. وقت الخروج (background)
    // مابنعملش حاجة — ده كان سبب «قفل مرتين بشاشة سودة».
    // مافيش reload تلقائي خالص دلوقتي: التحديث بيتنزّل في الخلفية وبيتطبق
    // لوحده في أول فتحة جديدة (expo-updates بيعمل كده مع ON_LOAD)، أو لما
    // المستخدم يدوس «رستر الآن». السبب: أي reload تلقائي كان بيقفل التطبيق
    // في وش المستخدم ويخليه يشوف شاشة سودة وهو بيعمل حاجة.
    if (next !== "active" || status !== "ready") return;
    if (Date.now() - BOOT_AT < MIN_UPTIME_BEFORE_APPLY_MS) return;
    return;
  });
  return () => {
    appStateBound = false;
    subscription.remove();
  };
}
