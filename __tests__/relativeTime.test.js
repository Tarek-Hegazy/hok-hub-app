// اختبارات الوقت النسبي بالعربي — src/utils/relativeTime.ts
const { relativeArabic } = require("../src/utils/relativeTime");

const NOW = new Date("2026-12-19T12:00:00.000Z");
const ago = (ms) => new Date(NOW.getTime() - ms).toISOString();

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("relativeArabic", () => {
  test("بيرجع نص فاضي للقيمة الفاضية أو التاريخ الغلط", () => {
    expect(relativeArabic(null)).toBe("");
    expect(relativeArabic("not-a-date")).toBe("");
  });

  test("أقل من دقيقة = الآن", () => {
    expect(relativeArabic(ago(30 * 1000))).toBe("الآن");
  });

  test("المفرد والمثنى والجمع في الدقايق", () => {
    expect(relativeArabic(ago(MINUTE))).toBe("منذ دقيقة");
    expect(relativeArabic(ago(2 * MINUTE))).toBe("منذ دقيقتين");
    expect(relativeArabic(ago(5 * MINUTE))).toBe("منذ 5 دقائق");
  });

  test("11 وأكتر بيرجع للمفرد المنصوب مش جمع", () => {
    expect(relativeArabic(ago(11 * MINUTE))).toBe("منذ 11 دقيقة");
  });

  test("الساعات بنفس قواعد الجمع", () => {
    expect(relativeArabic(ago(2 * HOUR))).toBe("منذ ساعتين");
    expect(relativeArabic(ago(3 * HOUR))).toBe("منذ 3 ساعات");
  });

  test("الأيام والأسابيع", () => {
    expect(relativeArabic(ago(2 * DAY))).toBe("منذ يومين");
    expect(relativeArabic(ago(3 * DAY))).toBe("منذ 3 أيام");
    expect(relativeArabic(ago(3 * WEEK))).toBe("منذ 3 أسابيع");
  });

  test("أقدم من سنة بيرجع التاريخ نفسه مش وقت نسبي", () => {
    const text = relativeArabic(ago(400 * DAY));
    expect(text.startsWith("منذ")).toBe(false);
    expect(text).toContain("2025");
  });
});
