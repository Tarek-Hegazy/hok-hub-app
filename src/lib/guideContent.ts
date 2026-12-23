// src/lib/guideContent.ts
//
// محتوى شاشة «الدليل»: الكروت الثلاثة اللي بنبدأ بيهم (البوسز، دليل المبتدئين،
// هيروز تبدأ بيهم). النصوص والأرقام بتيجي من ملف JSON في الريبو (public/data)
// وبتتقرأ من URL وقت التشغيل، والنسخة المدمجة تحت بتشتغل أوفلاين ومن أول فتحة.
//
// الصور مربوطة بمفتاح الكارت ومدمجة مع التطبيق: الكارت بيعرض صورة اللعبة
// الرسمية اللي معاه، ولو المفتاح مش معروف بيرجع لصورة الدليل العامة.

export interface GuideCard {
  key: string;
  kicker: string;
  title: string;
  line: string;
  meta: string;
  image: string;
}

export interface GuideContent {
  version: number;
  cards: GuideCard[];
}

export const GUIDE_ART: Record<string, number> = {
  bosses: require("../../src/assets/guides/bosses.jpg"),
  beginner: require("../../src/assets/guides/beginner.jpg"),
  tile: require("../../src/assets/guides/guide-tile.png"),
};

/** صور المهارات/الأبطال جوه كارت «هيروز تبدأ بيهم». */
export const GUIDE_HERO_ART: number[] = [
  require("../../src/assets/guides/arthur.jpg"),
  require("../../src/assets/guides/baiqi.jpg"),
];

export const BUNDLED_GUIDE: GuideContent = require("../../assets/data/guides/guide.json");

/** صورة الكارت من مفتاحه؛ اللي مش معروف بياخد صورة الدليل العامة. */
export function artForCard(card: GuideCard): number {
  return GUIDE_ART[card.image] ?? GUIDE_ART.tile;
}

/** أي شكل جاي من الشبكة لازم يعدي من هنا قبل ما يترسم. */
export function normalizeGuideContent(value: unknown): GuideContent | null {
  const raw = value as { version?: unknown; cards?: unknown } | null;
  if (!raw || !Array.isArray(raw.cards)) return null;
  const cards = raw.cards
    .map((entry): GuideCard | null => {
      const card = entry as Record<string, unknown> | null;
      if (!card) return null;
      const title = typeof card.title === "string" ? card.title.trim() : "";
      if (!title) return null;
      return {
        key: typeof card.key === "string" ? card.key : title,
        kicker: typeof card.kicker === "string" ? card.kicker : "",
        title,
        line: typeof card.line === "string" ? card.line : "",
        meta: typeof card.meta === "string" ? card.meta : "",
        image: typeof card.image === "string" ? card.image : "tile",
      };
    })
    .filter((card): card is GuideCard => card !== null);
  if (cards.length === 0) return null;
  return { version: typeof raw.version === "number" ? raw.version : 1, cards };
}
