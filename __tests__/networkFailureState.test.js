// فشل الشبكة: الشاشات بتسجّل في bus الرجوع، وأول ما النت يرجع بتنادي المحاولة
// تاني لوحدها — دي الحالة اللي كانت بتفضل شاشة فاضية للأبد.
const { subscribeReconnect, emitReconnect } = require("../src/lib/reconnectBus");

describe("الرجوع بعد انقطاع الشبكة", () => {
  test("كل المسجلين بيتنادوا لما النت يرجع", () => {
    const first = jest.fn();
    const second = jest.fn();
    const offFirst = subscribeReconnect(first);
    const offSecond = subscribeReconnect(second);

    emitReconnect();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    offFirst();
    offSecond();
  });

  test("اللي بيلغي الاشتراك مابيتناداش", () => {
    const listener = jest.fn();
    const off = subscribeReconnect(listener);
    off();
    emitReconnect();
    expect(listener).not.toHaveBeenCalled();
  });

  test("اشتراك واحد بيلغي نفسه أثناء التنفيذ مابيكسرش الباقي", () => {
    const calls = [];
    const offA = subscribeReconnect(() => {
      calls.push("a");
      offA();
    });
    const offB = subscribeReconnect(() => calls.push("b"));

    emitReconnect();
    emitReconnect();

    expect(calls.filter((c) => c === "b").length).toBe(2);
    expect(calls.filter((c) => c === "a").length).toBe(1);
    offB();
  });
});
