// src/share/types.ts
//
// أنواع مشتركة بين نسختي الكابتشر (نيتيف / ويب) وبين البوستر.

/** صورة اتكابتشرت من الشاشة: الـuri إما ملف مؤقت على الموبايل أو data URL على الويب. */
export type CapturedImage = {
  uri: string;
  /** العرض والارتفاع بالبكسل الفعلي للصورة الناتجة. */
  width: number;
  height: number;
  /**
   * ارتفاع الجزء الظاهر فعلًا من الشاشة وقت الكابتشر (dp). على الويب ده ارتفاع
   * منطقة السكرول نفسها (أقل من ارتفاع النافذة بسبب الهيدر)، وعلى الموبايل
   * بيتساب فاضي والبوستر بيستخدم ارتفاع النافذة.
   */
  viewportHeight?: number;
  /**
   * مواضع الحدود الطبيعية جوه الصورة (بداية كل قسم/كارت كبير) بالـdp من أولها.
   * البوستر بيقصّ البانلات على الحدود دي عشان مايقصّش عنصر في نصه.
   */
  breaks?: number[];
  /**
   * عدد dp من أول الصورة بيتشال (مش بيتعرض في البوستر). مستخدم في شاشة البطل:
   * كارت البطل بيتكرر في أول كل تاب، فبنشيله من التابات التانية عشان البوستر
   * مايبقاش فيه نفس الشاشة أكتر من مرة.
   */
  skipTop?: number;
  /** آخر بيكسل فيه محتوى فعلي (dp من أول الصورة) — تحته الصفحة فاضية. */
  contentBottom?: number;
};

/** سكرين شوت واحدة + اسم الشاشة/التاب اللي جت منه. */
export type ShareCapture = CapturedImage & {
  label: string;
  /** ارتفاع المحتوى المنطقي (dp) وقت الكابتشر — البوستر بيقصّ على أساسه. */
  logicalHeight: number;
};

/** كارت واحد في البوستر: شريحة من كابتشر (offset + height بالـdp). */
export type ShareCard = {
  captureIndex: number;
  offset: number;
  height: number;
};

export type SharePosterData = {
  /** اسم البطل/المعدة. */
  title: string;
  /** سطر صغير تحت الاسم: الدور واللين والتير. */
  subtitle: string;
  /** سطر الدعوة: «جرّب … من تطبيق هوك هاب». */
  tagline: string;
  captures: ShareCapture[];
  /** ارتفاع الشاشة المنطقي وقت الكابتشر (اللي بيتحدد بيه حجم كل بانل). */
  viewportHeight: number;
  /** عرض الشاشة المنطقي. */
  viewportWidth: number;
  /**
   * كروت محددة بالشاشة (بدل التقسيم التلقائي): البطل بيختار ٥ أقسام بعينها
   * (كارت البطل، المهارات، بناء المعدات، المواجهة، النصائح).
   */
  cards?: ShareCard[];
  /** صورة العنصر نفسه (أيقونة المعدة/التعويذة، صورة البطل) للهيدر. */
  imageUri?: string;
};

/** أقصى عدد بكسلات للصورة الواحدة — حماية من الـOOM على الأجهزة الضعيفة. */
export const MAX_CAPTURE_PIXELS = 6_000_000;

/** مقياس الكابتشر: أعلى جودة ممكنة من غير ما نعدّي ميزانية البكسلات. */
export function captureScaleFor(width: number, height: number, preferred = 2): number {
  if (!width || !height) return 1;
  const byBudget = Math.sqrt(MAX_CAPTURE_PIXELS / (width * height));
  return Math.max(1, Math.min(preferred, byBudget));
}
