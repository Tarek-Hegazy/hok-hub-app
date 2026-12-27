// أقسام «استكشف الأقسام»: جدول home_sections هو مصدر الظهور والترتيب.
// القراءة بترجّع { data, error } عشان الشاشة تفرّق بين «القراءة فشلت» و«مفيش
// أقسام معروضة» — قبل كده الاتنين كانوا بيوصلوا كقايمة فاضية.

import { supabase } from "../lib/supabaseClient";
import { refreshVersionedCache } from "../lib/datasetVersion";
import { CACHE_KEYS } from "../lib/offlineCache";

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

export interface HomeSectionsResult {
  data: HomeSection[];
  /** رسالة الخطأ لو القراءة فشلت — null يعني القراءة نجحت و`data` هي الحقيقة. */
  error: string | null;
}

export async function fetchHomeSections(): Promise<HomeSectionsResult> {
  try {
    // بالإصدار: أقسام الرئيسية صغيرة وثابتة، فبتتنزّل مرة وبتتخزن، ومابتتقراش
    // تاني إلا لو نسختها على السيرفر اتغيّرت.
    const { rows } = await refreshVersionedCache<HomeSection>({
      key: CACHE_KEYS.homeSections,
      table: "home_sections",
      fetchRows: async () => {
        const { data, error } = await supabase
          .from("home_sections")
          .select("key,title_ar,subtitle_ar,route,sort_order,is_visible,scope,row")
          .order("sort_order", { ascending: true });
        if (error) throw new Error(error.message);
        return (data ?? []) as HomeSection[];
      },
    });
    return { data: rows, error: null };
  } catch (error) {
    return { data: [], error: error instanceof Error ? error.message : "read failed" };
  }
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
