// كاش تفاصيل البطل: امتى نعتبره قديم ونعيد الجلب؟
//
// الحالة الحقيقية اللي الاختبار ده بيحاكيها: مياو سين (312) اتفتح قبل ما
// بياناته تتكتب، فاتخزنت نسخة فاضية من غير بصمة. بعد كده السيرفر بقى عنده
// بيانات جديدة. النسخة القديمة دي لازم تتعامل كقديمة وتتعاد، وإلا الصفحة
// تفضل فاضية للأبد.
const { isHeroDetailStale } = require("../src/lib/heroDetailFreshness");

describe("isHeroDetailStale", () => {
  test("مفيش نسخة مخزنة: لازم جلب", () => {
    expect(isHeroDetailStale(undefined, { updated_at: "2026-12-22T11:10:29Z" })).toBe(true);
    expect(isHeroDetailStale(null, null)).toBe(true);
  });

  test("نسخة مخزنة من غير بصمة: قديمة مهما كان الصف", () => {
    const oldCache = { id: "312", combo: [], builds: [] };
    expect(isHeroDetailStale(oldCache, { updated_at: "2026-12-22T11:10:29Z" })).toBe(true);
    expect(isHeroDetailStale({ ...oldCache, updated_at: "" }, { updated_at: "2026-12-22T11:10:29Z" })).toBe(
      true,
    );
  });

  test("البطل مش في القايمة المحلية: بنجيب نسخته", () => {
    expect(
      isHeroDetailStale({ updated_at: "2026-12-22T11:00:35Z" }, undefined),
    ).toBe(true);
  });

  test("بصمة أقدم من السيرفر: قديمة", () => {
    expect(
      isHeroDetailStale(
        { updated_at: "2026-12-22T11:00:35Z" },
        { updated_at: "2026-12-22T11:10:29Z" },
      ),
    ).toBe(true);
  });

  test("نفس البصمة: مش محتاجة إعادة جلب", () => {
    expect(
      isHeroDetailStale(
        { updated_at: "2026-12-22T11:10:29Z" },
        { updated_at: "2026-12-22T11:10:29Z" },
      ),
    ).toBe(false);
  });
});

describe("محاكاة حالة مياو سين", () => {
  // كاش قديم: اتفتح قبل ما الكومبو والبيلد يتكتبوا (مفيش updated_at أصلًا).
  const oldCachedDetail = { id: "312", name: { ar: "مياو سين" }, combo: [], builds: [] };
  // القايمة المحلية بعد المزامنة: صف 312 بنسخة السيرفر الجديدة.
  const listHero = { id: "312", updated_at: "2026-12-22T11:10:29.159165+00:00" };
  // النسخة اللي بترجع من السيرفر بعد الجلب.
  const freshDetail = {
    id: "312",
    updated_at: "2026-12-22T11:10:29.159165+00:00",
    combo: [{ name: { ar: "الكومبو الأساسي" }, steps: [{ type: "skill", skillId: "31220" }] }],
    builds: [{ name: { ar: "بناء الضرر" }, itemIds: ["boots_of_tranquility"] }],
    difficulty: 3,
  };

  test("النسخة القديمة بتتحسب قديمة فالطلب بيتعمل", () => {
    expect(isHeroDetailStale(oldCachedDetail, listHero)).toBe(true);
  });

  test("بعد الجلب الصفحة بتبقى فيها كومبو وبيلد وصعوبة", () => {
    const stored = isHeroDetailStale(oldCachedDetail, listHero) ? freshDetail : oldCachedDetail;
    expect(stored.combo.length).toBeGreaterThan(0);
    expect(stored.builds.length).toBeGreaterThan(0);
    expect(stored.difficulty).toBe(3);
    // والنسخة الجديدة بقت مطابقة للسيرفر فمفيش طلبات متكررة.
    expect(isHeroDetailStale(freshDetail, listHero)).toBe(false);
  });

  test("ولو البطل مش في القايمة المحلية خالص، برضه بنجيب نسخته", () => {
    expect(isHeroDetailStale(oldCachedDetail, undefined)).toBe(true);
  });
});
