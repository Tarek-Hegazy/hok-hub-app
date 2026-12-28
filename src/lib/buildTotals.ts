// src/lib/buildTotals.ts
//
// حساب مجاميع البيلد (سمات + ذهب) في مكان واحد، لأن شاشتين بيستخدموه:
// «قارن بناءين» و«محاكي البيلد». قبل كده كان جوه شاشة المقارنة، ونقلناه هنا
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
    .filter(
      (entry) =>
        entry && typeof entry === "object" && typeof (entry as { ar?: unknown }).ar === "string",
    )
    .map((entry) => (entry as { ar: string }).ar);
};

export type StatTotal = {
  /** مجموع النسبة المئوية (أو الرقم الثابت لو السمة ثابتة بس). */
  value: number;
  pct: boolean;
  /** الجزء الثابت لما السمة ليها الجزئين: البوت بيضيف +50 سرعة حركة ثابتة،
   * ومعدة تانية بتضيف +7.5%. خلطهم في رقم واحد كان بيطلّع «65%» بدل «50 + 7.5%». */
  flat?: number;
};

export type Totals = {
  map: Map<string, StatTotal>;
  cost: number;
};

/** مجاميع البيلد: خريطة سمة → (قيمة، نسبة؟، ثابت؟) + إجمالي الذهب. */
export function computeBuildTotals(build: (BuildItem | null)[]): Totals {
  const flat = new Map<string, number>();
  const pct = new Map<string, number>();
  let cost = 0;
  build.forEach((item) => {
    if (!item) return;
    cost += item.cost || 0;
    // نفس المعدة بتحط نفس السمة مرتين (اسم عام + اسم محدد بنفس القيمة) في
    // بعض صفوف المصدر: بنحسبها مرة واحدة للمعدة الواحدة، ومعدتين مختلفتين
    // بيتجمعوا عادي.
    const perItem = new Map<string, { value: number; pct: boolean }>();
    (item.attributes || []).forEach((attr) => {
      const name = displayAttributeName(localized(attr.name));
      const raw = String(attr.value || "");
      // «+100/5s» كانت بتتحول 1005 لأننا كنا بنشيل كل حاجة غير الأرقام،
      // فبناخد أول رقم في النص بس. نفس الإصلاح اللي كان على فرع المقارنة.
      const first = raw.match(/-?\d+(?:\.\d+)?/);
      const num = first ? parseFloat(first[0]) : 0;
      const isPct = raw.includes("%");
      const key = `${name}|${isPct ? "pct" : "flat"}`;
      const existing = perItem.get(key);
      if (existing) existing.value = Math.max(existing.value, num);
      else perItem.set(key, { value: num, pct: isPct });
    });
    perItem.forEach((entry, key) => {
      const name = key.slice(0, key.lastIndexOf("|"));
      if (entry.pct) pct.set(name, (pct.get(name) || 0) + entry.value);
      else flat.set(name, (flat.get(name) || 0) + entry.value);
    });
  });

  const map = new Map<string, StatTotal>();
  const names = new Set([...flat.keys(), ...pct.keys()]);
  names.forEach((name) => {
    const flatValue = flat.get(name) || 0;
    const pctValue = pct.get(name);
    if (pctValue === undefined) {
      map.set(name, { value: flatValue, pct: false });
    } else if (!flatValue) {
      map.set(name, { value: pctValue, pct: true });
    } else {
      map.set(name, { value: pctValue, pct: true, flat: flatValue });
    }
  });
  return { map, cost };
}

/** قيمة سمة في نص واحد، زي ما شاشة المقارنة بتعرضها. */
export function formatStat(v?: StatTotal): string {
  if (!v) return "0";
  const main = `${v.value}${v.pct ? "%" : ""}`;
  return v.flat ? `${v.flat} + ${main}` : main;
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
