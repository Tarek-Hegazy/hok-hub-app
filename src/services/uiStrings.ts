// نصوص الواجهة اللي بيحررها الأدمن (جدول ui_strings).
// أي فشل قراية بيرجّع قايمة فاضية، وكل شاشة عندها نص افتراضي في الكود
// فمفيش شاشة بتفرغ لو الجدول لسه مش موجود.

import { supabase } from "../lib/supabaseClient";

export interface UiStringRow {
  key: string;
  value_ar: string;
  scope: string;
}

export async function fetchUiStrings(): Promise<UiStringRow[]> {
  const { data, error } = await supabase
    .from("ui_strings")
    .select("key,value_ar,scope")
    .order("key", { ascending: true });
  if (error) return [];
  return (data ?? []) as UiStringRow[];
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
