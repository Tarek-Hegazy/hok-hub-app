// src/services/destinations.ts
//
// وجهات الأزرار: بدل ما حد يكتب اسم شاشة بإيده، بنخزّن نص واحد بالشكل
// `Route` أو `Route?key=value` (مثال: HeroDetail?heroId=123) ونفس الصيغة دي
// اللي أي شاشة بتقرأها بتروح للوجهة الصح.
//
// الفايل ده هو المصدر الوحيد للقراءة والكتابة: الـpicker بيبني القيمة هنا،
// والزراير بتفتحها بـ resolveDestination.

import { useMemo } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { localizedText } from "../components/heroes/heroData";

export interface Destination {
  /** النص المخزّن. */
  value: string;
  /** الاسم اللي بيتعرض في القايمة. */
  label: string;
  /** نوع الوجهة، للتجميع في الـpicker. */
  group: string;
}

export interface ResolvedDestination {
  route: string;
  params?: Record<string, unknown>;
}

/** بيحوّل النص المخزّن لنداء تنقل. */
export function resolveDestination(value: string | null | undefined): ResolvedDestination | null {
  if (!value) return null;
  const [route, query] = value.split("?");
  if (!route) return null;
  if (!query) return { route };
  const params: Record<string, unknown> = {};
  for (const pair of query.split("&")) {
    const [rawKey, rawValue] = pair.split("=");
    if (!rawKey) continue;
    params[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue ?? "");
  }
  return { route, params };
}

/** بيبني نص الوجهة من شاشة ومعاملاتها. */
export function buildDestination(route: string, params?: Record<string, string | number>): string {
  const entries = Object.entries(params ?? {}).filter(
    ([, value]) => value !== undefined && value !== null && `${value}` !== "",
  );
  if (!entries.length) return route;
  return `${route}?${entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&")}`;
}

/** الشاشات الثابتة اللي تنفع وجهة من غير معاملات. */
export const STATIC_SCREENS: Destination[] = [
  { value: "Home", label: "الرئيسية", group: "شاشات" },
  { value: "Community", label: "المجتمع", group: "شاشات" },
  { value: "Updates", label: "التحديثات", group: "شاشات" },
  { value: "HeroesList", label: "الأبطال", group: "شاشات" },
  { value: "HeroRanking", label: "ترتيب الأبطال", group: "شاشات" },
  { value: "TierList", label: "تير ليست", group: "شاشات" },
  { value: "ItemsList", label: "المعدات", group: "شاشات" },
  { value: "SpellsList", label: "التعويذات", group: "شاشات" },
  { value: "EmblemsList", label: "الأركانا", group: "شاشات" },
  { value: "RedeemCodes", label: "أكواد الاسترداد", group: "شاشات" },
  { value: "BuildCompare", label: "قارن البيلد", group: "شاشات" },
  { value: "AccountMarket", label: "عروض شركاء", group: "شاشات" },
  { value: "OffersList", label: "العروض", group: "شاشات" },
  { value: "Teams", label: "الفرق", group: "شاشات" },
];

/**
 * كل الوجهات المتاحة دلوقتي: الشاشات الثابتة + محتوى التطبيق اللي محمّل
 * في الستور (أبطال، معدات، تعويذات). المحتوى بيتقرأ من الستور عشان الـpicker
 * ميعملش استعلامات إضافية على الداتا.
 */
export function useDestinations(): Destination[] {
  const heroes = useSelector((s: RootState) => (s.heroes as any).data ?? []);
  const equipment = useSelector((s: RootState) => (s.equipment as any).data ?? []);
  const spells = useSelector((s: RootState) => (s.spells as any).data ?? []);

  return useMemo(() => {
    const list: Destination[] = [...STATIC_SCREENS];
    for (const hero of heroes as any[]) {
      list.push({
        value: buildDestination("HeroDetail", { heroId: String(hero.id) }),
        label: localizedText(hero.name, "بطل"),
        group: "أبطال",
      });
    }
    for (const item of equipment as any[]) {
      list.push({
        value: buildDestination("EquipmentDetail", { itemId: String(item.id) }),
        label: localizedText(item.name, "معدة"),
        group: "معدات",
      });
    }
    for (const spell of spells as any[]) {
      // شاشة التعويذات مفيهاش مسار تفاصيل بمعامل، فالوجهة هي الشاشة نفسها.
      list.push({
        value: "SpellsList",
        label: `تعويذة: ${localizedText(spell.name, "")}`.trim(),
        group: "تعويذات",
      });
    }
    return list;
  }, [heroes, equipment, spells]);
}
