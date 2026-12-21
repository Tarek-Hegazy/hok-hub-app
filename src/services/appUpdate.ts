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
  const settings = await fetchAppSettings([LATEST_VERSION_KEY, STORE_URL_KEY, FORCE_OFF_KEY]);
  const version = (settings[LATEST_VERSION_KEY] ?? "").trim();
  if (!version) return null;
  return {
    version,
    storeUrl: (settings[STORE_URL_KEY] ?? "").trim(),
    forced: (settings[FORCE_OFF_KEY] ?? "").trim() !== "1",
  };
}
