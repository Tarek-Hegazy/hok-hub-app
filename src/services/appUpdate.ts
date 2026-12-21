// src/services/appUpdate.ts
//
// فحص وجود تحديث: أحدث إصدار متاح و لينك صفحة المتجر بيتقروا من جدول
// ui_strings (مفاتيح app.latest_version و app.store_url) — يعني بيتغيروا من
// لوحة الأدمن من غير ما ننشر تحديث للتطبيق.

import { supabase } from "../lib/supabaseClient";

export const LATEST_VERSION_KEY = "app.latest_version";
export const STORE_URL_KEY = "app.store_url";

export interface AppRelease {
  version: string;
  storeUrl: string;
}

export async function fetchLatestRelease(): Promise<AppRelease | null> {
  const { data, error } = await supabase
    .from("ui_strings")
    .select("key,value_ar")
    .in("key", [LATEST_VERSION_KEY, STORE_URL_KEY]);
  if (error || !data) return null;
  const map = new Map<string, string>();
  for (const row of data as { key: string; value_ar: string | null }[]) {
    map.set(row.key, (row.value_ar ?? "").trim());
  }
  const version = map.get(LATEST_VERSION_KEY) ?? "";
  if (!version) return null;
  return { version, storeUrl: map.get(STORE_URL_KEY) ?? "" };
}
