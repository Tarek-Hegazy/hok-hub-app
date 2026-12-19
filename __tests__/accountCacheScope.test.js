// كاش الحساب مربوط بالحساب: حساب تاني على نفس الجهاز مايشوفش بيانات اللي قبله.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const { saveCache, readCache, CACHE_KEYS, purgeUserCache } = require("../src/lib/offlineCache");

describe("كاش مربوط بالحساب", () => {
  beforeEach(async () => {
    await purgeUserCache("user-a");
    await purgeUserCache("user-b");
  });

  test("مفاتيح حسابين مختلفين مابيتلاقوش", () => {
    expect(CACHE_KEYS.teams("user-a")).not.toBe(CACHE_KEYS.teams("user-b"));
    expect(CACHE_KEYS.teamMessages("user-a", "team-1")).not.toBe(
      CACHE_KEYS.teamMessages("user-b", "team-1"),
    );
  });

  test("رسايل نفس الفريق بتتخزن منفصلة لكل حساب", async () => {
    await saveCache(CACHE_KEYS.teamMessages("user-a", "team-1"), [
      { id: "a1", message: "من الحساب أ" },
    ]);
    await saveCache(CACHE_KEYS.teamMessages("user-b", "team-1"), [
      { id: "b1", message: "من الحساب ب" },
    ]);

    await expect(readCache(CACHE_KEYS.teamMessages("user-a", "team-1"))).resolves.toEqual([
      { id: "a1", message: "من الحساب أ" },
    ]);
    await expect(readCache(CACHE_KEYS.teamMessages("user-b", "team-1"))).resolves.toEqual([
      { id: "b1", message: "من الحساب ب" },
    ]);
  });

  test("تسجيل الخروج بيمسح كاش صاحبه بس", async () => {
    await saveCache(CACHE_KEYS.teams("user-a"), [{ id: "t1" }]);
    await saveCache(CACHE_KEYS.teams("user-b"), [{ id: "t2" }]);
    await saveCache(CACHE_KEYS.teamMessages("user-a", "team-1"), [{ id: "a1" }]);

    await purgeUserCache("user-a");

    await expect(readCache(CACHE_KEYS.teams("user-a"))).resolves.toBeNull();
    await expect(readCache(CACHE_KEYS.teamMessages("user-a", "team-1"))).resolves.toBeNull();
    await expect(readCache(CACHE_KEYS.teams("user-b"))).resolves.toEqual([{ id: "t2" }]);
  });
});
