// src/services/appUpdate.ts
//
// إعدادات التحديث كلها في جدول app_settings (مفتاح/قيمة) وبيتحكم فيها الأدمن
// من شاشة «تحديث التطبيق»: أحدث إصدار متاح، لينك صفحة المتجر، وهل التحديث
// إجباري ولا لأ.

import { fetchAppSettings } from "./appSettings";

export const LATEST_VERSION_KEY = "app.latest_version";
export const STORE_URL_KEY = "app.store_url";
export const FORCED_KEY = "app.update_forced";

export interface AppRelease {
  version: string;
  storeUrl: string;
  /** إجباري = مفيش زر إغلاق، والمستخدم لازم يحدّث. */
  forced: boolean;
}

const TRUE_VALUES = /^(1|true|yes|on)$/i;

export async function fetchLatestRelease(): Promise<AppRelease | null> {
  const settings = await fetchAppSettings([LATEST_VERSION_KEY, STORE_URL_KEY, FORCED_KEY]);
  const version = (settings[LATEST_VERSION_KEY] ?? "").trim();
  if (!version) return null;
  return {
    version,
    storeUrl: (settings[STORE_URL_KEY] ?? "").trim(),
    forced: TRUE_VALUES.test((settings[FORCED_KEY] ?? "").trim()),
  };
}
