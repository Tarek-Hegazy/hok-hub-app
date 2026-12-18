// إعدادات نصية يكتبها الأدمن (جدول app_settings: مفتاح/قيمة).
// أي فشل قراية (الجدول لسه مش موجود) بيرجّع خريطة فاضية، والشاشات بتكمل
// بالقيم الافتراضية اللي في الكود.

import { supabase } from "../lib/supabaseClient";

export const FREE_SCREEN_BANNER_TITLE = "free_screen.banner_title";
export const FREE_SCREEN_BANNER_SUBTITLE = "free_screen.banner_subtitle";

export type AppSettings = Record<string, string>;

export async function fetchAppSettings(keys: string[]): Promise<AppSettings> {
  if (!keys.length) return {};
  const { data, error } = await supabase
    .from("app_settings")
    .select("key,value")
    .in("key", keys);
  if (error) return {};
  const map: AppSettings = {};
  for (const row of (data ?? []) as { key: string; value: string | null }[]) {
    if (typeof row.value === "string" && row.value.trim()) map[row.key] = row.value;
  }
  return map;
}

/** بيحفظ إعداد واحد. بيرجّع رسالة الخطأ أو null. */
export async function saveAppSetting(key: string, value: string): Promise<string | null> {
  const { error } = await supabase
    .from("app_settings")
    .upsert(
      { key, value: value.trim(), updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
  return error ? error.message : null;
}
