// src/services/heroContentOverrides.ts
//
// تعديلات نصوص الأبطال بتتخزن في جدول لوحده (hero_content_overrides) بدل ما
// تتكتب فوق الداتا الأصلية: كل صف = حقل واحد في بطل واحد. القراءة بتطبّق
// التعديل فوق الأصل، ومسح الصف بيرجّع النص الأصلي زي ما كان.

import { supabase } from "../lib/supabaseClient";
import type { Hero } from "../store/slices/heroesSlice";
import { readVersionedCache, refreshVersionedCache } from "../lib/datasetVersion";
import { CACHE_KEYS } from "../lib/offlineCache";

export const HERO_OVERRIDE_FIELDS = [
  "name",
  "hero_title",
  "description",
  "playstyleGuide",
  "skills",
  "guideVideos",
  "role",
  "lane",
  "difficulty",
  "playstyle_tips",
  "power_spikes",
  "common_mistakes",
  "pick_when",
  "avoid_when",
  "strengths",
  "weaknesses",
] as const;

export type HeroOverrideField = (typeof HERO_OVERRIDE_FIELDS)[number];
export type HeroFieldOverrides = Partial<Record<HeroOverrideField, unknown>>;
export type HeroOverridesByHero = Record<string, HeroFieldOverrides>;

type OverrideRow = { hero_id: unknown; field: unknown; value: unknown };

const isOverrideField = (value: string): value is HeroOverrideField =>
  (HERO_OVERRIDE_FIELDS as readonly string[]).includes(value);

function collect(rows: unknown): HeroOverridesByHero {
  const map: HeroOverridesByHero = {};
  if (!Array.isArray(rows)) return map;
  for (const row of rows as { hero_id?: unknown; field?: unknown; value?: unknown }[]) {
    const field = typeof row?.field === "string" ? row.field : "";
    if (!isOverrideField(field) || row.hero_id == null) continue;
    const heroId = String(row.hero_id);
    const bucket = map[heroId] ?? (map[heroId] = {});
    bucket[field] = row.value;
  }
  return map;
}

/**
 * كل التعديلات مرة واحدة — التطبيق بيحمّلها مع قايمة الأبطال.
 *
 * بالإصدار: الجدول ده أكبر حاجة بتتنزّل في الفتحة (أكتر من ألف صف)، وكان
 * بيتسحب كامل كل فتحة. دلوقتي بنقارن نسخته من المانيفست الموحّد، ولو مفيش
 * تغيير بنقرا من الكاش على الجهاز من غير أي طلب. لو المانيفست مش متاح
 * (أوفلاين) بنرجع للكاش، ولو مفيش كاش بنسحب عادي زي الأول.
 */
export async function fetchHeroOverrides(): Promise<HeroOverridesByHero> {
  try {
    const { rows } = await refreshVersionedCache<OverrideRow>({
      key: CACHE_KEYS.heroOverrides,
      table: "hero_content_overrides",
      fetchRows: async () => {
        const { data, error } = await supabase
          .from("hero_content_overrides")
          .select("hero_id,field,value");
        if (error) throw new Error(error.message);
        return (data ?? []) as OverrideRow[];
      },
    });
    return collect(rows);
  } catch {
    const cached = await readVersionedCache<OverrideRow>(CACHE_KEYS.heroOverrides);
    return collect(cached?.rows ?? []);
  }
}

/** تعديلات بطل واحد — شاشة التعديل بتستخدمها. */
export async function fetchHeroOverridesFor(heroId: string): Promise<HeroFieldOverrides> {
  const { data, error } = await supabase
    .from("hero_content_overrides")
    .select("field,value")
    .eq("hero_id", heroId);
  if (error) return {};
  return (
    collect(
      ((data ?? []) as { field: string; value: unknown }[]).map((row) => ({
        ...row,
        hero_id: heroId,
      })),
    )[heroId] ?? {}
  );
}

/** القيمة المعدّلة بتغلب الأصل. */
export function applyHeroOverrides<T extends Hero>(
  hero: T,
  overrides?: HeroFieldOverrides | null,
): T {
  if (!overrides) return hero;
  const next: Record<string, unknown> = { ...(hero as unknown as Record<string, unknown>) };
  let changed = false;
  for (const [field, value] of Object.entries(overrides)) {
    if (value === undefined) continue;
    next[field] = value;
    changed = true;
  }
  return changed ? (next as T) : hero;
}

async function currentUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/** بيحفظ الحقول المعدّلة بس. بيرجّع رسالة الخطأ أو null لو نجح. */
export async function saveHeroOverrides(
  heroId: string,
  fields: HeroFieldOverrides,
): Promise<string | null> {
  const entries = Object.entries(fields).filter(
    ([field, value]) => isOverrideField(field) && value !== undefined,
  );
  if (!entries.length) return null;
  const updatedBy = await currentUserId();
  const updatedAt = new Date().toISOString();
  const rows = entries.map(([field, value]) => ({
    hero_id: heroId,
    field,
    value: value ?? null,
    updated_by: updatedBy,
    updated_at: updatedAt,
  }));
  const { error } = await supabase
    .from("hero_content_overrides")
    .upsert(rows, { onConflict: "hero_id,field" });
  return error ? error.message : null;
}

/** مسح تعديلات (حقول محددة أو البطل كله) = رجوع للأصل. */
export async function clearHeroOverrides(
  heroId: string,
  fields?: HeroOverrideField[],
): Promise<string | null> {
  let query = supabase.from("hero_content_overrides").delete().eq("hero_id", heroId);
  if (fields && fields.length) query = query.in("field", fields);
  const { error } = await query;
  return error ? error.message : null;
}
