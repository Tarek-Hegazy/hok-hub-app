// src/lib/guideContent.ts
//
// محتوى «دليل اللاعب»: تلات أدلة (البوسز، المبتدئين، أبطال تبدأ بيهم)، وكل
// دليل فيه أقسام وعناصر تفصيلية. المحتوى كله من ملف JSON في الريبو
// (public/data/guides/guide.json) وبيتحدّث من غير build، والنسخة المدمجة تحت
// بتشتغل أوفلاين ومن أول فتحة.
//
// الملف بيوصل بصيغة *_ar (المصدر الأصلي) وبيتحوّل هنا لأسماء الحقول اللي
// الشاشات بتقراها. مفيش أي نص بيتغيّر: اللي في الملف هو اللي بيتعرض.

export interface GuideItem {
  label: string;
  text: string;
}

export interface GuideSection {
  id: string;
  title: string;
  badge: string;
  intro: string;
  items: GuideItem[];
}

export interface GuideDetail {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  readMinutes: number;
  sections: GuideSection[];
  sources: string[];
  /** أسماء المصادر اللي بتتعرض في آخر الدليل؛ فاضية = سطر «مواقع موثوقة» العام. */
  sourceLabel: string;
}

export interface GuideContent {
  version: number;
  guides: GuideDetail[];
}

/** صور كروت الدليل وهيدر الشاشة التفصيلية — من أصول اللعبة الرسمية المدمجة. */
export const GUIDE_ART: Record<string, number> = {
  bosses: require("../../src/assets/guides/bosses/overlord.webp"),
  beginner: require("../../src/assets/guides/beginner.webp"),
  "starter-heroes": require("../../src/assets/guides/arthur.jpg"),
  "pro-tips": require("../../src/assets/guides/pro-tips.webp"),
  // التلاتة دول مالهمش غلاف رسمي في اللعبة، وكانوا كلهم واخدين صورة الكتاب
  // (tile) فالكروت كانت متطابقة. كل واحد بقى له فن من أصول اللعبة، وفوقه
  // أيقونة نوع الدليل.
  glossary: require("../../src/assets/images/cards/emblems.webp"),
  settings: require("../../src/assets/images/cards/compare.jpg"),
  ranks: require("../../src/assets/images/cards/tier.jpg"),
  tile: require("../../src/assets/guides/guide-tile.png"),
};

/**
 * أيقونة نوع الدليل، اللي بتتقعد فوق فن الكارت في شاشة «دليل اللعب».
 * الأربعة الأخيرة بس (نصايح المحترفين، القاموس، الإعدادات، الرانكات) لأن
 * فنّهم مش بيقول نوع الدليل لوحده.
 */
export const GUIDE_TYPE_ICON: Record<string, string> = {
  "pro-tips": "sparkles-outline",
  glossary: "book-outline",
  settings: "options-outline",
  ranks: "podium-outline",
};

/** صور البوسز الخمسة في دليل البوسز (أصول اللعبة، مقصوصة على الحفرة). */
export const BOSS_ART: Record<string, number> = {
  overlord: require("../../src/assets/guides/bosses/overlord.webp"),
  tyrant: require("../../src/assets/guides/bosses/tyrant.webp"),
  "shadow-tyrant": require("../../src/assets/guides/bosses/shadow-tyrant.webp"),
  "shadow-overlord": require("../../src/assets/guides/bosses/shadow-overlord.webp"),
  tempest: require("../../src/assets/guides/bosses/tempest-dragon.webp"),
};

/** صور الأبطال العشرة في دليل «أبطال تبدأ بيهم». */
export const HERO_ART: Record<string, number> = {
  arthur: require("../../src/assets/guides/heroes/arthur.webp"),
  baiqi: require("../../src/assets/guides/heroes/baiqi.webp"),
  houyi: require("../../src/assets/guides/heroes/houyi.webp"),
  direnjie: require("../../src/assets/guides/heroes/direnjie.webp"),
  zilong: require("../../src/assets/guides/heroes/zilong.webp"),
  dianwei: require("../../src/assets/guides/heroes/dianwei.webp"),
  daji: require("../../src/assets/guides/heroes/daji.webp"),
  angela: require("../../src/assets/guides/heroes/angela.webp"),
  caiyan: require("../../src/assets/guides/heroes/caiyan.webp"),
  liushan: require("../../src/assets/guides/heroes/liushan.webp"),
};

/** السطر الصغير فوق عنوان كل كارت (نفس نصوص الكروت الحالية). */
const CARD_KICKER: Record<string, string> = {
  bosses: "أهداف الماب",
  beginner: "من الدقيقة 0 لـ20",
  "starter-heroes": "أبطال سهلين للبداية",
  "pro-tips": "مايكرو · ماكرو · عادات",
};

const RAW_BUNDLED_GUIDE = require("../../assets/data/guides/guide.json");

export const BUNDLED_GUIDE: GuideContent = normalizeGuideContent(RAW_BUNDLED_GUIDE) ?? {
  version: 1,
  guides: [],
};

/** صورة الكارت/الهيدر من مفتاح الدليل؛ اللي مش معروف بياخد صورة الدليل العامة. */
export function artForGuide(guideId: string): number {
  return GUIDE_ART[guideId] ?? GUIDE_ART.tile;
}

export function bossArt(sectionId: string): number | null {
  return BOSS_ART[sectionId] ?? null;
}

export function heroArt(sectionId: string): number | null {
  return HERO_ART[sectionId] ?? null;
}

/** أول توقيت في نص («4:00 · ريسباون 4:00») أو null لو مفيش توقيت. */
export function firstTime(value: string): string | null {
  const match = /\d{1,2}:\d{2}/.exec(value);
  return match ? match[0] : null;
}

export function kickerForGuide(guideId: string): string {
  return CARD_KICKER[guideId] ?? "";
}

/** «8 أقسام» — عدد الأقسام الحقيقي من الملف. */
export function sectionCountLabel(count: number): string {
  if (count <= 0) return "";
  if (count === 1) return "قسم واحد";
  if (count === 2) return "قسمان";
  return `${count} أقسام`;
}

/** «6 دقايق قراءة». */
export function readMinutesLabel(minutes: number): string {
  if (minutes <= 0) return "";
  if (minutes === 1) return "دقيقة قراءة";
  if (minutes === 2) return "دقيقتين قراءة";
  return `${minutes} دقايق قراءة`;
}

const LRI = "\u2066";
const PDI = "\u2069";
const NUMERIC_RUN = /[0-9][0-9.,:+\-–/]*/g;

/**
 * الأرقام والأوقات (4:00، 0–4، 20+) بتتعزل LTR جوه النص العربي، وإلا بتتقلب.
 * نفس منطق الباتش نوتس، وبيتستخدم في شاشتي الدليل.
 */
export function isolateGuideText(value: string): string {
  return value.replace(NUMERIC_RUN, (match) => `${LRI}${match}${PDI}`);
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function parseItems(value: unknown): GuideItem[] {
  if (!Array.isArray(value)) return [];
  const items: GuideItem[] = [];
  value.forEach((entry) => {
    const item = entry as Record<string, unknown> | null;
    if (!item) return;
    const label = text(item.label_ar).trim();
    const body = text(item.text_ar).trim();
    if (!label && !body) return;
    items.push({ label, text: body });
  });
  return items;
}

function parseSections(value: unknown): GuideSection[] {
  if (!Array.isArray(value)) return [];
  const sections: GuideSection[] = [];
  value.forEach((entry, index) => {
    const section = entry as Record<string, unknown> | null;
    if (!section) return;
    const title = text(section.title_ar).trim();
    if (!title) return;
    const items = parseItems(section.items);
    if (items.length === 0) return;
    sections.push({
      id: text(section.id, `section-${index}`),
      title,
      badge: text(section.badge_ar).trim(),
      intro: text(section.intro_ar).trim(),
      items,
    });
  });
  return sections;
}

/** أي شكل جاي من الشبكة (أو من النسخة المدمجة) لازم يعدي من هنا قبل ما يترسم. */
export function normalizeGuideContent(value: unknown): GuideContent | null {
  const raw = value as { version?: unknown; guides?: unknown } | null;
  if (!raw || !Array.isArray(raw.guides)) return null;
  const guides: GuideDetail[] = [];
  raw.guides.forEach((entry, index) => {
    const guide = entry as Record<string, unknown> | null;
    if (!guide) return;
    const title = text(guide.title_ar).trim();
    const id = text(guide.id).trim();
    if (!title || !id) return;
    const sections = parseSections(guide.sections);
    if (sections.length === 0) return;
    const sources = Array.isArray(guide.sources)
      ? guide.sources.map((source) => text(source).trim()).filter(Boolean)
      : [];
    guides.push({
      id,
      order: typeof guide.order === "number" ? guide.order : index + 1,
      title,
      subtitle: text(guide.subtitle_ar).trim(),
      readMinutes: typeof guide.read_minutes === "number" ? guide.read_minutes : 0,
      sections,
      sources,
      sourceLabel: text(guide.source_label_ar).trim(),
    });
  });
  if (guides.length === 0) return null;
  guides.sort((a, b) => a.order - b.order);
  return { version: typeof raw.version === "number" ? raw.version : 1, guides };
}

export function guideById(content: GuideContent, guideId: string): GuideDetail | null {
  return content.guides.find((guide) => guide.id === guideId) ?? null;
}
