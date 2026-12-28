// اختبارات حسابات التنقل في شاشة الدليل — src/lib/guideScroll.ts
//
// الباج اللي المختبر بلّغ عنه: في «دليل البوسز» الدوسة على «تمبست دراجون»
// (بوس لسه ماتفتحش) وانت نازل في الصفحة كانت مابتعملش أي حاجة ظاهرة، ولازم
// تخرج من الدليل وترجع عشان تشتغل. السبب إن النزول كان بيقرا offsets[bossId]
// والقياس ده بيتسجل للبوس المفتوح بس.
const { bossJumpTarget, shouldJumpToBoss } = require("../src/lib/guideScroll");

const STRIP = 96; // ارتفاع شريط البوسز اللاصق
const BODY_Y = 1240; // مكان كارت البوس في المحتوى (ثابت لكل البوسز)
const TARGET = BODY_Y - STRIP - 6;

describe("bossJumpTarget", () => {
  test("بينزل على كارت البوس تحت الشريط اللاصق", () => {
    expect(bossJumpTarget(BODY_Y, STRIP)).toBe(TARGET);
  });

  test("القياس لكل بوس مش شرط يكون موجود — الهدف بيتحسب من الكارت نفسه", () => {
    // القديم: offsets[bossId] ولو مش موجود كان النزول بيتخطّى بالكامل.
    const openedOnly = { overlord: BODY_Y };
    const oldTarget = (id) =>
      typeof openedOnly[id] === "number" ? openedOnly[id] - STRIP - 6 : null;
    expect(oldTarget("tempest")).toBeNull();
    expect(bossJumpTarget(BODY_Y, STRIP)).toBe(TARGET);
  });

  test("من غير قياس بيرجع null بدل ما يرمي", () => {
    expect(bossJumpTarget(null, STRIP)).toBeNull();
    expect(bossJumpTarget(undefined, STRIP)).toBeNull();
  });

  test("مابينزلش تحت الصفر", () => {
    expect(bossJumpTarget(40, STRIP)).toBe(0);
  });
});

describe("shouldJumpToBoss", () => {
  test("نازل تحت الكارت: ينزل", () => {
    expect(shouldJumpToBoss(TARGET + 300, TARGET)).toBe(true);
  });

  test("واقف عند الكارت: مفيش نزول", () => {
    expect(shouldJumpToBoss(TARGET, TARGET)).toBe(false);
  });

  test("فوق الكارت (أول الصفحة): مفيش نزول", () => {
    expect(shouldJumpToBoss(0, TARGET)).toBe(false);
    expect(shouldJumpToBoss(TARGET - 1, TARGET)).toBe(false);
  });
});
