// اختبارات عدد المشاهدات — src/utils/formatViewCount.ts
const { formatViewCount } = require("../src/utils/formatViewCount");

describe("formatViewCount", () => {
  test("الأرقام الصغيرة بتطلع زي ما هي", () => {
    expect(formatViewCount(0)).toBe("0");
    expect(formatViewCount(999)).toBe("999");
  });

  test("من ألف بتطلع K بالتقريب لتحت", () => {
    expect(formatViewCount(1000)).toBe("1K");
    expect(formatViewCount(1500)).toBe("1K");
    expect(formatViewCount(999999)).toBe("999K");
  });

  test("من مليون بتطلع M بالتقريب لتحت", () => {
    expect(formatViewCount(1000000)).toBe("1M");
    expect(formatViewCount(2500000)).toBe("2M");
  });
});
