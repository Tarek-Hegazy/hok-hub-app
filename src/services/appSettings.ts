// إعدادات نصية يكتبها الأدمن (جدول app_settings: مفتاح/قيمة).
// أي فشل قراية (الجدول لسه مش موجود) بيرجّع خريطة فاضية، والشاشات بتكمل
// بالقيم الافتراضية اللي في الكود.

import { supabase } from "../lib/supabaseClient";
import { refreshVersionedCache } from "../lib/datasetVersion";
import { CACHE_KEYS } from "../lib/offlineCache";

export const FREE_SCREEN_BANNER_TITLE = "free_screen.banner_title";
export const FREE_SCREEN_BANNER_SUBTITLE = "free_screen.banner_subtitle";

export type AppSettings = Record<string, string>;

export type AppSettingRow = { key: string; value: string | null };

/**
 * كل الإعدادات من الكاش بالإصدار: الجدول صغير (٥ صفوف) وبيتنزّل مرة واحدة،
 * وأي قراءة تانية (الموسم النشط مثلًا) بتاخده من نفس الكاش من غير طلب.
 */
export async function fetchAllAppSettings(): Promise<AppSettingRow[]> {
  const { rows } = await refreshVersionedCache<AppSettingRow>({
    key: CACHE_KEYS.appSettings,
    table: "app_settings",
    fetchRows: async () => {
      const { data, error } = await supabase.from("app_settings").select("key,value");
      if (error) throw new Error(error.message);
      return (data ?? []) as AppSettingRow[];
    },
  });
  return rows;
}

export async function fetchAppSettings(keys: string[]): Promise<AppSettings> {
  if (!keys.length) return {};
  try {
    const rows = await fetchAllAppSettings();
    const map: AppSettings = {};
    for (const row of rows) {
      if (keys.includes(row.key) && typeof row.value === "string" && row.value.trim()) {
        map[row.key] = row.value;
      }
    }
    return map;
  } catch {
    return {};
  }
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
