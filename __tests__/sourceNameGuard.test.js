// حارس أسماء المصادر على الرندر: الجملة اللي فيها اسم مصدر بتتشال قبل العرض.
const { stripSourceNames, hasSourceName } = require("../src/lib/sourceNames");

describe("حارس أسماء المصادر", () => {
  test("بيسيب النص النضيف زي ما هو", () => {
    const clean = "المواجهة بتميل لصالحه بسبب ضرر مستمر وسيطرة على المسافة.";
    expect(stripSourceNames(clean)).toBe(clean);
    expect(hasSourceName(clean)).toBe(false);
  });

  test("بيشيل الجملة اللي فيها اسم مصدر ويسيب الباقي", () => {
    const dirty = "بيغلبه بسبب ضرر مستمر، حسب بيانات hokstats.";
    const out = stripSourceNames(dirty);
    expect(out).toContain("بيغلبه بسبب ضرر مستمر");
    expect(out.toLowerCase()).not.toContain("hokstats");
    expect(out.toLowerCase()).not.toContain("حسب بيانات");
  });

  test("بيشيل الصيغة اللي من غير اسم صريح (حسب مصدر اللعبة)", () => {
    const dirty = "العلاقة قديمة ومحتاجة تأكيد، حسب مصدر اللعبة الرسمي.";
    const out = stripSourceNames(dirty);
    expect(out).toContain("العلاقة قديمة ومحتاجة تأكيد");
    expect(out).not.toContain("مصدر اللعبة");
  });

  test("لو كل النص فيه اسم مصدر بيرجّع فاضي", () => {
    expect(stripSourceNames("حسب بيانات hub-game.")).toBe("");
  });

  test("بيتعامل مع الفاضي والـnull", () => {
    expect(stripSourceNames("")).toBe("");
    expect(stripSourceNames(null)).toBe("");
    expect(stripSourceNames(undefined)).toBe("");
    expect(hasSourceName(null)).toBe(false);
  });
});
