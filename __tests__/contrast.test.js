// اختبارات حسابات التباين (WCAG) — src/utils/contrast.ts
const {
  HEX_PATTERN,
  isValidHex,
  normalizeHex,
  relativeLuminance,
  contrastRatio,
  MIN_READABLE_CONTRAST,
} = require("../src/utils/contrast");

describe("isValidHex", () => {
  test("بيقبل hex ثلاثي وسداسي بأي حالة حروف", () => {
    expect(isValidHex("#fff")).toBe(true);
    expect(isValidHex("#FFFFFF")).toBe(true);
    expect(isValidHex("#1a2B3c")).toBe(true);
  });

  test("بيرفض القيم اللي مش hex صحيح", () => {
    expect(isValidHex("fff")).toBe(false);
    expect(isValidHex("#ffff")).toBe(false);
    expect(isValidHex("#gggggg")).toBe(false);
    expect(isValidHex("")).toBe(false);
    expect(isValidHex(undefined)).toBe(false);
  });

  test("نمط HEX_PATTERN متطابق مع نفس القواعد", () => {
    expect(HEX_PATTERN.test("#abc")).toBe(true);
    expect(HEX_PATTERN.test("#abcd")).toBe(false);
  });
});

describe("normalizeHex", () => {
  test("بيحوّل الثلاثي لسداسي بحروف كبيرة", () => {
    expect(normalizeHex("#abc")).toBe("#AABBCC");
  });

  test("بيشيل المسافات الزايدة وبيكبّر الحروف", () => {
    expect(normalizeHex("  #00ff88  ")).toBe("#00FF88");
  });

  test("بيرجع null لأي قيمة مش hex", () => {
    expect(normalizeHex("blue")).toBeNull();
    expect(normalizeHex(null)).toBeNull();
  });
});

describe("relativeLuminance", () => {
  test("الأسود لمعانه صفر والأبيض لمعانه واحد", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
  });

  test("بيرجع null لو اللون مش hex", () => {
    expect(relativeLuminance("#12")).toBeNull();
  });
});

describe("contrastRatio", () => {
  test("الأبيض على الأسود = 21 والنسبة مايعة (مش فارقة الترتيب)", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
  });

  test("نفس اللون = 1", () => {
    expect(contrastRatio("#3b82f6", "#3b82f6")).toBeCloseTo(1, 5);
  });

  test("بيرجع null لو أي لون مش صحيح", () => {
    expect(contrastRatio("#000", "nope")).toBeNull();
  });

  test("حد القراءة WCAG AA = 4.5 ورمادي غامق يعدّيه", () => {
    expect(MIN_READABLE_CONTRAST).toBe(4.5);
    expect(contrastRatio("#595959", "#FFFFFF")).toBeGreaterThan(MIN_READABLE_CONTRAST);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeLessThan(MIN_READABLE_CONTRAST);
  });
});
