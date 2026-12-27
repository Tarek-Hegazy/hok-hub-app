// نصوص الواجهة اللي بيحررها الأدمن (جدول ui_strings).
// أي فشل قراية بيرجّع قايمة فاضية، وكل شاشة عندها نص افتراضي في الكود
// فمفيش شاشة بتفرغ لو الجدول لسه مش موجود.

import { supabase } from "../lib/supabaseClient";
import { readVersionedCache, refreshVersionedCache } from "../lib/datasetVersion";
import { CACHE_KEYS } from "../lib/offlineCache";

export interface UiStringRow {
  key: string;
  value_ar: string;
  scope: string;
}

export async function fetchUiStrings(): Promise<UiStringRow[]> {
  // بالإصدار: لو النصوص ماتغيّرتش مفيش طلب خالص (النسخة جاية من النسخة
  // الموحّدة)، ولو اتغيّرت بنستبدل الكاش كله.
  //
  // أي فشل (أوفلاين أو طلب النسخة وقع) بيرجّع آخر نصوص معروفة من الكاش، ولو
  // مفيش كاش بيرجّع قايمة فاضية — الشاشات عندها نص افتراضي في الكود، فمفيش
  // شاشة بتفرغ ومفيش استثناء بيطلع من غير ما حد يمسكه.
  try {
    const { rows } = await refreshVersionedCache<UiStringRow>({
      key: CACHE_KEYS.uiStrings,
      table: "ui_strings",
      fetchRows: async () => {
        const { data, error } = await supabase
          .from("ui_strings")
          .select("key,value_ar,scope")
          .order("key", { ascending: true });
        if (error) throw new Error(error.message);
        return (data ?? []) as UiStringRow[];
      },
    });
    return rows;
  } catch {
    const cached = await readVersionedCache<UiStringRow>(CACHE_KEYS.uiStrings);
    return cached?.rows ?? [];
  }
}

export async function saveUiString(
  key: string,
  valueAr: string,
  scope: string,
): Promise<string | null> {
  const { error } = await supabase
    .from("ui_strings")
    .upsert(
      { key, value_ar: valueAr.trim(), scope, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
  return error ? error.message : null;
}
