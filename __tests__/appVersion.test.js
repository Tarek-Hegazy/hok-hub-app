// مقارنة أرقام الإصدار: أرقام مش نصوص.
const { compareVersions, isNewerVersion } = require("../src/lib/appVersion");

describe("compareVersions", () => {
  test("أحدث إصدار رقميًا", () => {
    expect(compareVersions("1.0.10", "1.0.9")).toBe(1);
    expect(compareVersions("1.2.0", "1.10.0")).toBe(-1);
    expect(compareVersions("1.0.2", "1.0.2")).toBe(0);
    expect(compareVersions("2.0", "1.9.9")).toBe(1);
  });
  test("أجزاء ناقصة أو لاحقة", () => {
    expect(compareVersions("1.0", "1.0.0")).toBe(0);
    expect(compareVersions("1.0.1-beta.2", "1.0.1")).toBe(0);
    expect(compareVersions("v1.1.0", "1.0.9")).toBe(1);
  });
  test("isNewerVersion", () => {
    expect(isNewerVersion("1.0.3", "1.0.2")).toBe(true);
    expect(isNewerVersion("1.0.2", "1.0.2")).toBe(false);
    expect(isNewerVersion("1.0.1", "1.0.2")).toBe(false);
  });
});
