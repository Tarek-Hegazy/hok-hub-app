// src/lib/buildTotals.ts
//
// حساب مجاميع البيلد (سمات + ذهب) في مكان واحد، لأن شاشتين بيستخدموه:
// «قارن بيلدين» و«محاكي البيلد». قبل كده كان جوه شاشة المقارنة، ونقلناه هنا
// بدل ما نكتب نسخة تانية تفرق عنها بعد أول تعديل.
//
// القاعدة زي ما هي: كل سمة بتتجمع بالاسم المعروض (displayAttributeName)،
// والقيمة رقم بيتقرأ من نص زي "+200" أو "+15/5s" أو "+20%". النسبة بتتعلّم
// من وجود "%" في النص الأصلي.

import { displayAttributeName } from "./attributeNames";

export type LocalizedName = string | { ar?: string; en?: string } | null;
export type ItemAttribute = { name?: LocalizedName; value?: string | number | null };
export type ItemPassive = {
  name?: LocalizedName;
  description?: LocalizedName;
};
export type BuildItem = {
  id: string;
  name: LocalizedName;
  image_url?: string;
  cost?: number;
  attributes?: ItemAttribute[];
  /** تصنيفات المعدة من نفس الجدول اللي شاشة المعدات بتقرأ منه: [{ ar }] */
  category?: unknown;
  /** نص تأثير المعدة (باسيف) — بيتعرض في المحاكي */
  passives?: ItemPassive[] | null;
  short_description?: LocalizedName;
};

/** الاسم المعروض من نص مترجم أو نص عادي. */
export const localized = (v: LocalizedName | undefined) =>
  typeof v === "string" ? v : (v?.ar ?? v?.en ?? "");

/** تصنيفات المعدة بالعربي — نفس منطق شاشة المعدات بالظبط. */
export const itemCategories = (field: unknown): string[] => {
  if (!Array.isArray(field)) return [];
  return (field as { ar?: unknown }[])
    .filter((entry) => entry && typeof entry === "object" && typeof (entry as { ar?: unknown }).ar === "string")
    .map((entry) => (entry as { ar: string }).ar);
};

export type Totals = {
  map: Map<string, { value: number; pct: boolean }>;
  cost: number;
};

/** مجاميع البيلد: خريطة سمة → (قيمة، نسبة؟) + إجمالي الذهب. */
export function computeBuildTotals(build: (BuildItem | null)[]): Totals {
  const map = new Map<string, { value: number; pct: boolean }>();
  let cost = 0;
  build.forEach((item) => {
    if (!item) return;
    cost += item.cost || 0;
    (item.attributes || []).forEach((attr) => {
      const name = displayAttributeName(localized(attr.name));
      const raw = String(attr.value || "");
      const num = parseFloat(raw.replace(/[^0-9.-]/g, "")) || 0;
      const cur = map.get(name) || { value: 0, pct: raw.includes("%") };
      cur.value += num;
      map.set(name, cur);
    });
  });
  return { map, cost };
}

/** قيمة سمة في نص واحد، زي ما شاشة المقارنة بتعرضها. */
export function formatStat(v?: { value: number; pct: boolean }): string {
  if (!v) return "0";
  return `${v.value}${v.pct ? "%" : ""}`;
}

/**
 * نص الزيادة اللي معدة واحدة بتضيفه للبيلد — "+200 هجوم سحري · +20% سرعة الهجوم".
 * بتتعرض جنب المعدة في المحاكي عشان المستخدم يشوف كل معدة بتعمل إيه.
 */
export function itemDeltaText(item: BuildItem): string {
  return (item.attributes || [])
    .map((attr) => {
      const name = displayAttributeName(localized(attr.name));
      const raw = String(attr.value || "").trim();
      return name ? `${raw} ${name}`.trim() : raw;
    })
    .filter(Boolean)
    .join(" · ");
}
