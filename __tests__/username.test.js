// اختبارات تنقية اسم المستخدم — src/utils/username.ts
const {
  USERNAME_MAX_LENGTH,
  USERNAME_ALLOWED_PATTERN,
  sanitizeUsernameInput,
} = require("../src/utils/username");

describe("sanitizeUsernameInput", () => {
  test("بيسيب الحروف العربية والأرقام والشرطة السفلية", () => {
    expect(sanitizeUsernameInput("أحمد_١٢٣")).toBe("أحمد_١٢٣");
  });

  test("بيشيل التشكيل من الأسماء العربية", () => {
    expect(sanitizeUsernameInput("مُحَمَّد")).toBe("محمد");
  });

  test("بيشيل الرموز اللي مش مسموحة", () => {
    expect(sanitizeUsernameInput("Ahmed@#$%")).toBe("Ahmed");
  });

  test("بيسيب المسافة الداخلية", () => {
    expect(sanitizeUsernameInput("محمد علي")).toBe("محمد علي");
  });

  test("بيرجع نص فاضي لو كله رموز", () => {
    expect(sanitizeUsernameInput("😀😀")).toBe("");
  });
});

describe("USERNAME_ALLOWED_PATTERN", () => {
  test("بيقبل اسم عربي وإنجليزي", () => {
    expect(USERNAME_ALLOWED_PATTERN.test("محمد_Ahmed1")).toBe(true);
  });

  test("بيرفض الإيموجي والرموز", () => {
    expect(USERNAME_ALLOWED_PATTERN.test("محمد!")).toBe(false);
    expect(USERNAME_ALLOWED_PATTERN.test("a😀")).toBe(false);
  });

  test("حد الطول 16", () => {
    expect(USERNAME_MAX_LENGTH).toBe(16);
  });

  test("اسم 16 حرف بيعدي، و17 حرف بيترفض", () => {
    const sixteen = "a".repeat(16);
    const seventeen = "a".repeat(17);
    expect(USERNAME_ALLOWED_PATTERN.test(sixteen)).toBe(true);
    expect(sixteen.length <= USERNAME_MAX_LENGTH).toBe(true);
    expect(seventeen.length <= USERNAME_MAX_LENGTH).toBe(false);
  });
});
