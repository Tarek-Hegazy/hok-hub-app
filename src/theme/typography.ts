// src/theme/typography.ts

import { StyleSheet } from "react-native";

const FONT_FAMILIES = {
  Tajawal: {
    regular: require("@expo-google-fonts/tajawal/Tajawal_400Regular.ttf"),
    medium: require("@expo-google-fonts/tajawal/Tajawal_500Medium.ttf"),
    semibold: require("@expo-google-fonts/tajawal/Tajawal_700Bold.ttf"),
    bold: require("@expo-google-fonts/tajawal/Tajawal_700Bold.ttf"),
  },
  Cairo: {
    regular: require("@expo-google-fonts/cairo/Cairo_400Regular.ttf"),
    medium: require("@expo-google-fonts/cairo/Cairo_500Medium.ttf"),
    semibold: require("@expo-google-fonts/cairo/Cairo_600SemiBold.ttf"),
    bold: require("@expo-google-fonts/cairo/Cairo_700Bold.ttf"),
  },
} as const;

/** الخط المدمج — ده اللي بيشتغل لو مفيش خط مرفوع من لوحة الأدمن. */
export const APP_FONT_FAMILY: keyof typeof FONT_FAMILIES = "Tajawal";
export const APP_FONT_ASSETS = FONT_FAMILIES[APP_FONT_FAMILY];

/**
 * أسماء العائلة ثابتة مهما كان مصدر الخط: المدمج أو ملف مرفوع من اللوحة.
 * كل الستايلات بتشير للأسماء دي، فتبديل الخط مش محتاج لمس أي شاشة.
 */
export const APP_FONT = {
  regular: "AppFont-Regular",
  medium: "AppFont-Medium",
  semibold: "AppFont-SemiBold",
  bold: "AppFont-Bold",
} as const;

export const APP_FONT_ALIASES = {
  // `useFonts` expects font assets here, not a registered family name string.
  "Orbitron-Bold": APP_FONT_ASSETS.bold,
} as const;

// مقياس واحد لكل أحجام النصوص في التطبيق. أي شاشة بتحتاج حجم تكتبه من هنا،
// مش رقم بإيديها — الأرقام المتقاربة (10/10.5، 11/11.5، 12/12.5، 13/13.5)
// كانت بتعمل نفس الشغل بأربع درجات مختلفة.
export const TYPE = {
  /** أصغر نص: كابشن، عدّادات، تلميحات صغيرة. */
  caption: 10,
  /** ليبل فوق حقل أو شيب صغير. */
  label: 11.5,
  /** النص الأساسي في الشاشات. */
  body: 13,
  /** نص فرعي أغمق قليلًا: وصف تحت عنوان. */
  sub: 14.5,
  /** عنوان قسم جوه صفحة. */
  section: 17,
  /** عنوان شاشة أو مودال. */
  title: 20,
  /** عنوان كبير في الهيدر. */
  display: 24,
  /** أكبر حجم: اسم البطل/البانر. */
  hero: 30,
} as const;

export const TYPOGRAPHY = StyleSheet.create({
  h1: {
    fontFamily: APP_FONT.bold,
    fontSize: 30,
    lineHeight: 40,
  },

  h2: {
    fontFamily: APP_FONT.bold,
    fontSize: 24,
    lineHeight: 34,
  },

  h3: {
    fontFamily: APP_FONT.semibold,
    fontSize: 20,
    lineHeight: 30,
  },

  h4: {
    fontFamily: APP_FONT.semibold,
    fontSize: 17,
    lineHeight: 26,
  },
  h5: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13,
    lineHeight: 22,
  },

  modalTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 20,
    lineHeight: 28,
  },

  body: {
    fontFamily: APP_FONT.regular,
    fontSize: 13,
    lineHeight: 24,
  },

  bodySmall: {
    fontFamily: APP_FONT.regular,
    fontSize: 12,
    lineHeight: 22,
  },

  bigCaption: {
    fontFamily: APP_FONT.semibold,
    fontSize: 12,
    lineHeight: 22,
  },

  caption: {
    fontFamily: APP_FONT.regular,
    fontSize: 11,
    lineHeight: 18,
  },

  chip: {
    fontFamily: APP_FONT.regular,
    fontSize: 11,
    lineHeight: 18,
  },

  button: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13,
    lineHeight: 22,
  },

  badge: {
    fontFamily: APP_FONT.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
});

/** Page and section type from the approved mockups. */
export const PAGE_TYPE = {
  title: { fontFamily: APP_FONT.bold, fontSize: 26, lineHeight: 34 },
  subtitle: { fontFamily: APP_FONT.semibold, fontSize: 12.5, lineHeight: 19 },
} as const;

export const SECTION_TYPE = {
  title: { fontFamily: APP_FONT.bold, fontSize: 17, lineHeight: 24 },
  /** The detail-screen head: rule plus a 15.5/24 bold title. */
  head: { fontFamily: APP_FONT.bold, fontSize: 15.5, lineHeight: 24 },
  subtitle: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 20 },
  rule: { width: 3, height: 34, borderRadius: 2 },
} as const;
