// src/lib/guideScroll.ts
//
// حسابات التنقل في شاشة الدليل — منفصلة عن الشاشة عشان تتختبر لوحدها.
//
// كارت البوس في «دليل البوسز» كارت واحد بيتغيّر محتواه، فمكانه في المحتوى
// ثابت لكل البوسز. القياس اللي بيتسجل على الكارت بيخص البوس المفتوح بس،
// فالاعتماد عليه في النزول معناها إن أي بوس لسه ماتفتحش يبقى من غير قياس،
// والدوسة عليه وانت نازل في الصفحة مابتعملش أي حاجة ظاهرة (الكارت بيتغيّر
// فوق الشاشة خارج اللي شايفه). الحساب هنا بيعتمد على مكان الكارت نفسه بس.

/** أعلى نقطة ننزل عندها لكارت البوس: مكانه ناقص الشريط اللاصق ومسافة صغيرة. */
export function bossJumpTarget(
  bodyY: number | null | undefined,
  stripHeight: number,
): number | null {
  if (typeof bodyY !== "number" || Number.isNaN(bodyY)) return null;
  return Math.max(0, bodyY - stripHeight - 6);
}

/**
 * بننزل بس لو المستخدم واقف تحت الكارت. لو هو فوقه أو عنده، الكارت قدامه
 * أصلاً والنزول كان هيحرّك الصفحة من غير داعي.
 */
export function shouldJumpToBoss(currentScrollY: number, target: number): boolean {
  return currentScrollY > target + 1;
}
