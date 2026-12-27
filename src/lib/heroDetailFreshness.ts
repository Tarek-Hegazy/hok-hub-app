// src/lib/heroDetailFreshness.ts
//
// هل نسخة تفاصيل البطل المخزنة على الجهاز قديمة؟
//
// المشكلة اللي الملف ده بيحلها: تفاصيل البطل بتتخزن محليًا (offline) عشان
// الصفحة تفتح أوفلاين، ومفيش عليها بصمة إصدار. فلما بيانات بطل تتكتب على
// السيرفر بعد ما حد فتح صفحته، النسخة القديمة كانت بتفضل معروضة للأبد.
//
// القاعدة: أي نسخة تفاصيل من غير `updated_at` (أو من غير صف مقابل في القايمة)
// بتتعامل على إنها قديمة وبتتعاد — مفيش اعتماد على مقارنة لوحدها.

export type HeroFreshnessFields =
  | {
      updated_at?: unknown;
      /** نسخة أساسية من الـprefetch (من غير skins/wallpapers/patch_history). */
      detail_core?: unknown;
    }
  | null
  | undefined;

const stampOf = (value: HeroFreshnessFields): string => {
  if (!value) return "";
  const stamp = (value as { updated_at?: unknown }).updated_at;
  return typeof stamp === "string" ? stamp.trim() : "";
};

/**
 * @param detail نسخة التفاصيل المخزنة (كاش) — أو undefined لو مفيش.
 * @param listHero صف القايمة الخفيفة لنفس البطل (اللي فيه updated_at من
 *   السيرفر) — أو undefined لو البطل مش موجود في القايمة المحلية.
 */
export function isHeroDetailStale(
  detail: HeroFreshnessFields,
  listHero: HeroFreshnessFields,
): boolean {
  // مفيش نسخة مخزنة أصلاً: لازم نجيبها.
  if (!detail) return true;
  // نسخة أساسية من الـprefetch: ماعلاش skins/wallpapers/patch_history،
  // فشاشة البطل بتجيب الصف الكامل مرة واحدة عند الفتح.
  if ((detail as { detail_core?: unknown }).detail_core) return true;
  const detailStamp = stampOf(detail);
  const listStamp = stampOf(listHero);
  // نسخة من غير بصمة: بنعتبرها قديمة مهما كانت.
  if (!detailStamp) return true;
  // البطل مش في القايمة المحلية: مفيش مرجع نقارن بيه، فبنجيبها.
  if (!listStamp) return true;
  return detailStamp !== listStamp;
}
