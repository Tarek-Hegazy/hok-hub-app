// اختبارات تنسيق الأرقام والتواريخ — src/lib/format.ts
const {
  toLatinDigits,
  formatNumber,
  formatPercent,
  formatRatio,
  formatDate,
} = require("../src/lib/format");

const ARABIC_INDIC = /[\u0660-\u0669]/;

describe("toLatinDigits", () => {
  test("بيحوّل الأرقام العربية-الهندية للاتينية", () => {
    expect(toLatinDigits("١٢٣٤٥٦٧٨٩٠")).toBe("1234567890");
  });

  test("بيحوّل الفاصلة العشرية وفاصلة الآلاف", () => {
    expect(toLatinDigits("٥٠٫٥٣")).toBe("50.53");
    expect(toLatinDigits("١٬٥٥٠")).toBe("1,550");
  });

  test("بيسيب النص اللاتيني زي ما هو", () => {
    expect(toLatinDigits("HOK 2026")).toBe("HOK 2026");
  });
});

describe("formatNumber", () => {
  test("بيفصل الآلاف بالشكل اللاتيني", () => {
    expect(formatNumber(1550)).toBe("1,550");
  });

  test("بيقصّر الكسر على خانتين", () => {
    expect(formatNumber(50.5312)).toBe("50.53");
  });

  test("بيحترم عدد الخانات المطلوب", () => {
    expect(formatNumber(3, { digits: 2 })).toBe("3.00");
  });

  test("بيرجع شرطة للقيم الفاضية", () => {
    expect(formatNumber(null)).toBe("—");
    expect(formatNumber(undefined)).toBe("—");
    expect(formatNumber(NaN)).toBe("—");
  });

  test("مفيش أي رقم عربي-هندي في الناتج", () => {
    expect(formatNumber(1234567)).not.toMatch(ARABIC_INDIC);
  });
});

describe("formatPercent", () => {
  test("بيقبل قيمة نسبية 0–1", () => {
    expect(formatPercent(0.5053)).toBe("50.53%");
  });

  test("بيقبل نسبة جاهزة 0–100 من غير ما يضربها", () => {
    expect(formatPercent(50.53)).toBe("50.53%");
  });

  test("بيرجع شرطة للقيمة الفاضية", () => {
    expect(formatPercent(null)).toBe("—");
  });
});

describe("formatRatio", () => {
  test("بيجمع الجزء والكل بشرطة مايلة", () => {
    expect(formatRatio(3, 5)).toBe("3/5");
  });

  test("بيعتبر الفاضي صفر", () => {
    expect(formatRatio(null, undefined)).toBe("0/0");
  });
});

describe("formatDate", () => {
  test("بيطلع التاريخ بأرقام لاتينية واسم شهر عربي", () => {
    const text = formatDate("2026-12-31");
    expect(text).toContain("2026");
    expect(text).toContain("ديسمبر");
    expect(text).not.toMatch(ARABIC_INDIC);
  });

  test("بيرجع شرطة للتاريخ الغلط أو الفاضي", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("not-a-date")).toBe("—");
  });
});
