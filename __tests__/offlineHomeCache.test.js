// الرئيسية أوفلاين: الكاش المحلي هو اللي بيفتح الشاشة من غير نت.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const { saveCache, readCache, removeCache, CACHE_KEYS } = require("../src/lib/offlineCache");

describe("كاش الرئيسية", () => {
  beforeEach(async () => {
    await removeCache(CACHE_KEYS.buildCompareItems);
  });

  test("اللي بيتحفظ بيرجع زي ما هو", async () => {
    const rows = [{ id: "1", name: { ar: "السيف الأعظم" } }];
    await saveCache(CACHE_KEYS.buildCompareItems, rows);
    await expect(readCache(CACHE_KEYS.buildCompareItems)).resolves.toEqual(rows);
  });

  test("كاش فاضي بيرجع null مش محتوى قديم", async () => {
    await expect(readCache(CACHE_KEYS.buildCompareItems)).resolves.toBeNull();
  });

  test("الحفظ الجديد بيستبدل القديم", async () => {
    await saveCache(CACHE_KEYS.buildCompareItems, [{ id: "1" }]);
    await saveCache(CACHE_KEYS.buildCompareItems, [{ id: "2" }]);
    await expect(readCache(CACHE_KEYS.buildCompareItems)).resolves.toEqual([{ id: "2" }]);
  });
});
