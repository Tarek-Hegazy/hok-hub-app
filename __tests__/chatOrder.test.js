// ترتيب رسايل الشات: السيرفر بيرجّع الأحدث الأول، والشاشة بتعرض الأقدم أولًا.
const { orderMessagesAscending } = require("../src/lib/chat");

const row = (id, at) => ({ id, created_at: at });

describe("orderMessagesAscending", () => {
  test("بتعكس ترتيب السيرفر للأقدم أولًا", () => {
    const server = [
      row("c", "2026-12-19T03:00:00Z"),
      row("b", "2026-12-19T02:00:00Z"),
      row("a", "2026-12-19T01:00:00Z"),
    ];
    expect(orderMessagesAscending(server).map((m) => m.id)).toEqual(["a", "b", "c"]);
  });

  test("بتشيل التكرار بنفس الـid", () => {
    const server = [
      row("b", "2026-12-19T02:00:00Z"),
      row("b", "2026-12-19T02:00:00Z"),
      row("a", "2026-12-19T01:00:00Z"),
    ];
    expect(orderMessagesAscending(server).map((m) => m.id)).toEqual(["a", "b"]);
  });

  test("بتتعامل مع null وarray فاضي", () => {
    expect(orderMessagesAscending(null)).toEqual([]);
    expect(orderMessagesAscending([])).toEqual([]);
  });

  test("مش بتعدّل المصفوفة الأصلية", () => {
    const server = [row("b", "2026-12-19T02:00:00Z"), row("a", "2026-12-19T01:00:00Z")];
    const copy = [...server];
    orderMessagesAscending(server);
    expect(server).toEqual(copy);
  });
});
