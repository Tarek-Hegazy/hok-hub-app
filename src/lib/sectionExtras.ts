// src/lib/sectionExtras.ts
//
// كارت «المواجهات» في شبكة الأقسام. الظهور والترتيب بتيجي من جدول
// home_sections، والكارت ده لسه مالهوش صف في الجدول، فبيتضاف من الكود بعد
// «الأركانا» على طول. أول ما يتضاف له صف (scope=home/explore, key=counter أو
// explore.counter) الكود بيسيبه زي ما هو ومش بيضيف نسخة تانية.

export const COUNTER_TILE = {
  key: "counter",
  title: "كونتر التيم",
  subtitle: "مين يغلب تيم الخصم",
  route: "Counter",
} as const;

type SectionLike = { key: string };

/**
 * بيضيف كارت المواجهات بعد «الأركانا» لو الجدول/القايمة مافيهاش كارت ليه.
 * `afterKeys` بيدعم المفتاحين: مفتاح الرئيسية (`emblems`) ومفتاح «استكشف
 * المزيد» (`explore.emblems`).
 */
export function withCounterTile<T extends SectionLike>(items: T[], make: () => T): T[] {
  if (items.some((item) => item.key === "counter" || item.key === "explore.counter")) {
    return items;
  }
  const anchor = items.findIndex(
    (item) => item.key === "emblems" || item.key === "explore.emblems",
  );
  const at = anchor >= 0 ? anchor + 1 : items.length;
  return [...items.slice(0, at), make(), ...items.slice(at)];
}
