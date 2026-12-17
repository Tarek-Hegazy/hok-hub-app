// مقاسات الشرايب/البادجات الصغيرة في مكان واحد، عشان كل الشرايب تبقى بنفس
// البادينج والفونت بدل ما كل شاشة تظبطها لوحدها.
import { APP_FONT } from "./typography";
import { RADIUS } from "./layout";

export const CHIP = {
  paddingHorizontal: 8,
  paddingVertical: 2,
  borderRadius: RADIUS.pill,
  fontFamily: APP_FONT.semibold,
  fontSize: 10,
  lineHeight: 14,
};

/** نسخة أصغر للشرايب اللي جوه سطر مع اسم (زي تاج الفرقة). */
export const CHIP_COMPACT = {
  paddingHorizontal: 5,
  paddingVertical: 1,
  borderRadius: 5,
  fontFamily: APP_FONT.semibold,
  fontSize: 9,
  lineHeight: 12,
};
