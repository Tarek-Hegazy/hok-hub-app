// أقسام «استكشف الأقسام»: جدول home_sections هو مصدر الظهور والترتيب.
// أي فشل قراية (الجدول لسه مش موجود) بيرجّع قايمة فاضية والشاشة بتكمل
// بالافتراضي اللي في الكود، فمفيش رئيسية بتقع.

import { supabase } from "../lib/supabaseClient";

export interface HomeSection {
  key: string;
  title_ar: string;
  subtitle_ar: string | null;
  route: string;
  sort_order: number;
  is_visible: boolean;
  scope: string;
  row: string;
}

export async function fetchHomeSections(): Promise<HomeSection[]> {
  const { data, error } = await supabase
    .from("home_sections")
    .select("key,title_ar,subtitle_ar,route,sort_order,is_visible,scope,row")
    .order("sort_order", { ascending: true });
  if (error) return [];
  return (data ?? []) as HomeSection[];
}

export async function setSectionVisibility(key: string, visible: boolean): Promise<string | null> {
  const { error } = await supabase
    .from("home_sections")
    .update({ is_visible: visible, updated_at: new Date().toISOString() })
    .eq("key", key);
  return error ? error.message : null;
}

/** بيحرّك قسم خطوة لفوق أو لتحت بتبديل sort_order مع اللي قبله/بعده. */
export async function moveSection(
  sections: HomeSection[],
  key: string,
  direction: "up" | "down",
): Promise<string | null> {
  const index = sections.findIndex((section) => section.key === key);
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || swapWith < 0 || swapWith >= sections.length) return null;
  const a = sections[index];
  const b = sections[swapWith];
  const first = await supabase
    .from("home_sections")
    .update({ sort_order: b.sort_order, updated_at: new Date().toISOString() })
    .eq("key", a.key);
  if (first.error) return first.error.message;
  const second = await supabase
    .from("home_sections")
    .update({ sort_order: a.sort_order, updated_at: new Date().toISOString() })
    .eq("key", b.key);
  return second.error ? second.error.message : null;
}
