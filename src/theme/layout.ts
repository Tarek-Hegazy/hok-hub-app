// src/theme/layout.ts

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
};

export const RADIUS = {
  /** 4px: inner pills, small badges, the tightest corners in the mockups. */
  xs: 4,
  sm: 8,
  md: 12,
  /** 10px: square filter badges that read as tiles rather than pills. */
  chip: 10,
  /** Card ground in the approved mockups (13-14). */
  card: 14,
  tile: 13,
  /**
   * 12px: نصف قطر عناصر الصف الواحد جنب بعض — شريط البحث وزرار «فلترة»
   * لازم ياخدوا نفس القيمة دي بالظبط، وإلا الصف بيبان كأنه هويتين.
   */
  control: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
};

/** Border widths. `hairline` is the default card/control edge. */
export const BORDER = {
  hairline: 1,
  control: 1.5,
  focus: 2,
};

/**
 * كارت الشبكة الرباعية (المعدات والتعويذات): ٤ كروت في الصف بنفس العرض
 * والزوايا وحجم الصورة — مصدر واحد عشان الشاشتين يبقوا متطابقين.
 */
export const GRID_CARD = {
  columns: 4,
  /** عرض الكارت جوه الصف (٤ × ٢٣٪ + الفراغات = الصف كامل). */
  width: "23%" as const,
  radius: RADIUS.md,
  gap: 6,
  image: 60,
};

export const SCREEN_PADDING = 16;
/**
 * المسافة بين الهيدر وأول عنصر في المحتوى — مصدر واحد لكل الشاشات.
 * قبل كده كل شاشة كانت بتحط بادينج مختلف (١٢ / ١٦ / ٢٠) وفوقه inset بتاع
 * شريط الحالة بيتحسب مرتين، فكان في فراغ كبير تحت الهيدر.
 */
export const SCREEN_TOP_GAP = 8;
export const TAB_BAR_HEIGHT = 60;
export const MIN_TOUCH_TARGET = 44;

export const ICON_SIZE = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  xxl: 40,
};

export const HEADER = {
  height: 52,
  compact: 48,
  large: 64,
};

export const CARD = {
  elevation: 3,
};

/**
 * ارتفاع شريط التدرّج اللي بيدوّب حافة صورة الغلاف في ستاتس بار الثيم.
 * مصدر واحد للبروفايل وتفاصيل البطل — مستحيل يختلفوا.
 */
export const IMAGE_TOP_FADE = 14;

/**
 * مساحة التنفس تحت شريط الحالة — مصدر واحد لكل الهيدرات (CustomHeader
 * وPageHeader). محسوبة من ارتفاع الشاشة: ١٢px للطويلة و٦px للقصيرة.
 */
export const TALL_SCREEN_MIN_HEIGHT = 780;
export const HEADER_TOP_BREATHING_TALL = 12;
export const HEADER_TOP_BREATHING_SHORT = 6;

export function headerTopBreathing(_windowHeight?: number): number {
  // قرار طارق (٢٢ ديسمبر): توحيد كل الهيدرات على المساحة الأوسع — مفيش هيدر
  // لازق في الستاتس بار، والقيمة واحدة على كل الشاشات وعلى أي ارتفاع.
  return HEADER_TOP_BREATHING_TALL;
}
