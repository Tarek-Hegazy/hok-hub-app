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

  test("حد الطول 14", () => {
    expect(USERNAME_MAX_LENGTH).toBe(14);
  });
});
