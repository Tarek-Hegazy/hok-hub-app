export interface ThemeColors {
  // Primary
  primary: string;
  primaryLight: string;
  primaryDark: string;
  onPrimary: string;
  /**
   * Filled-button ground: the brand gold itself in both modes, with a dark
   * label. Kept apart from `primary` because in light mode that one has to
   * stay deep for gold text on cream, while a filled button should still read
   * as the app gold.
   */
  primaryFill: string;
  onPrimaryFill: string;
  /**
   * Selected / active state (chips, filter pills, segmented controls, tabs).
   * The ground and its label live together as one pair so a selected state can
   * never pair a gold ground with an ink that only reads in one mode — that is
   * exactly how «الاساسيات» ended up brown-on-brown. Any selected state takes
   * both from here; changing the look of every selected control is one edit.
   */
  selectedFill: string;
  onSelectedFill: string;

  // Tier colors use the existing HeroDetail palette as canonical: it was the
  // only source with distinct S/A/B/C values; list colors were generic status colors.
  tierS: string;
  tierA: string;
  tierB: string;
  tierC: string;

  // Secondary
  accent: string;
  onAccent: string;
  whatsapp: string;
  onWhatsapp: string;

  // Backgrounds
  background: string;
  surface: string;
  surfaceElevated: string;
  navbar: string;
  inputBackground: string;

  // Text
  textPrimary: string;
  textSecondary: string;
  /** نص القراءة الطويل: بين الأساسي والثانوي، عشان الفقرات ماتبانش باهتة. */
  textBody: string;
  textMuted: string;
  textHighlight: string;
  /** Muted warm body copy under section heads. */
  sectionSubtitle: string;
  /** Bottom bar: idle icon/label, and the active icon/label + rule + halo. */
  barIdle: string;
  barActive: string;
  /** Card ground, one step above the page. */
  card: string;
  /** The brightest gold, for text and rims on dark surfaces. */
  goldBright: string;
  /** Warm cream for values on cards. */
  cream: string;
  /** Gold wash / hairline / border, the three alphas the mockups use. */
  goldWash: string;
  goldHairline: string;
  goldBorder: string;
  /** Stronger gold rims: rings and cover outlines. */
  goldRim: string;
  goldRimStrong: string;
  /** Round buttons and pills that sit over artwork. Same in both modes. */
  glass: string;
  glassDeep: string;
  onImage: string;
  /**
   * Artwork overlays. Cover images carry a bottom-up scrim so text stays
   * legible, and the copy on top of it is warm cream rather than pure white.
   * These are mode-independent by design: they sit on a photograph, not on the
   * page surface.
   */
  scrim: [string, string, string];
  scrimSoft: [string, string];
  /** Deeper scrims for the section tiles and the taller tool cards. */
  scrimStrong: [string, string, string];
  scrimDeep: [string, string, string];
  /** Four-stop scrim for the wide hero slide. */
  scrimHero: [string, string, string, string];
  /** Warm scrim with a long feather, seating code-drawn copy on artwork. */
  scrimArtText: [string, string, string, string, string, string];
  /** Brightest and mid warm creams for copy sitting on artwork. */
  onImageBright: string;
  onImageBody: string;
  /** Dark ink pill and the shadow under artwork copy. */
  inkPill: string;
  textShadowInk: string;
  /** Gold gradient for a call to action that sits on artwork. */
  ctaGradientOnImage: [string, string, string];
  titleGradientOnImage: [string, string, string];
  /** Paper veil behind copy on a bright slide. */
  paperVeil: string;
  /** The neon ring around an accent card. */
  neonRing: [string, string, string, string, string];
  /** The tab bar's gold disc and the glyph printed on it. */
  goldDiscGradient: [string, string, string];
  discGlyph: string;
  /** Tab bar ground, top to bottom. */
  barGradient: [string, string];
  /** Wordmark tagline ink on the header bar. */
  headerTagline: string;
  /** Neutral shadow ink, the one value every elevation shares. */
  shadowInk: string;
  onImageSoft: string;
  onImageDim: string;
  hairlineOnImage: string;
  hairlineOnImageStrong: string;
  /** Brand wordmark, call-to-action and title gradient stops. */
  wordmarkGradient: [string, string];
  wordmarkGradientStrong: [string, string, string];
  ctaGradient: [string, string, string];
  titleGradient: [string, string, string];
  placeholder: string;
  link: string;
  onDisabled: string;

  // Borders
  border: string;
  separator: string;
  inputBorder: string;

  // Gradients
  primaryGradient: [string, string, string];
  cardGradient: [string, string];

  // Badges
  badgeBackground: string;
  badgeBorder: string;

  // Status
  success: string;
  warning: string;
  error: string;
  /** Destructive surfaces: the wash and the edge of a "sign out"-style button. */
  errorWash: string;
  errorBorder: string;
  /** Tinted wash behind status chips that use success/info hues. */
  successWash: string;
  infoWash: string;
  onSuccess: string;
  onError: string;
  info: string;
  /**
   * اسم قناة الفيديو: أزرق ماية فاتح على الكارت الغامق، وأزرق أغمق شوية في
   * الفاتح — أفتح من كده على الكريمي بيبهت. مش نفس اللون في الوضعين عن قصد.
   */
  channelBlue: string;
  disabled: string;
  skeleton: string;
  skeletonHighlight: string;
  primarySoft: string;

  // ألوان أسماء المستخدمين حسب نوع الحساب (مصدر واحد لكل الشاشات)
  nameAdmin: string;
  nameAdminOnImage: string;
  nameModerator: string;
  nameStreamer: string;
  nameCreator: string;
  nameShopStart: string;
  nameShopEnd: string;

  // وسائط وأسطح ثابتة القيمة في الوضعين (مش بتتغير مع الثيم)
  mediaBackdrop: string;
  arcanaBlue: string;
  emblemBlue: string;
  inkNavy: string;
  inkOnLight: string;
  inkDeep: string;
  successBright: string;
  dangerDeep: string;
  youtubeRed: string;
  onImageGold: string;
  onImageCream: string;
  onImageCreamDim: string;
  onImageMuted: string;

  // Overlay
  overlay: string;
  backdrop: string;

  // Background image
  backgroundImage: string | null;

  backgroundSecondary: string;
  contentOverlay: string;
}

/**
 * الوضع الحالي من الألوان نفسها، للكومبوننتس اللي بتاخد theme كـ prop مش من
 * useTheme. النص الأساسي في الدارك أبيض وفي اللايت حبر غامق.
 */
export const isDarkTheme = (theme: ThemeColors): boolean => theme.textPrimary === "#FFFFFF";

export const darkColors: ThemeColors = {
  tierS: "#D4A84F",
  tierA: "#6DBB4F",
  tierB: "#E38B3D",
  tierC: "#9A9A9A",
  // The app's gold, the one the wordmarks and the tab bar ring use. The old
  // muted brown-gold that used to sit here is gone; every screen reads this.
  primary: "#E7C27A",
  primaryLight: "#F6D79B",
  primaryDark: "#CC9C53",
  onPrimary: "#1A1408",
  primaryFill: "#E7C27A",
  onPrimaryFill: "#1A1408",
  selectedFill: "#E7C27A",
  onSelectedFill: "#1A1408",

  nameAdmin: "#FF6675",
  nameAdminOnImage: "#E0564C",
  nameModerator: "#FF6675",
  nameStreamer: "#E2B84A",
  nameCreator: "#E2B84A",
  nameShopStart: "#8FDCFF",
  nameShopEnd: "#2E9BFF",

  accent: "#D9B87C",
  onAccent: "#1A1408",
  whatsapp: "#25D366",
  onWhatsapp: "#06281A",
  background: "#111111",

  backgroundSecondary: "#171717",

  surface: "#212121",

  surfaceElevated: "#2A2A2A",

  // Deliberately the same value as `background`: the header must never read
  // as a separate strip above the page. Change both together or not at all.
  navbar: "#111111",
  inputBackground: "#1D1D1D",

  textPrimary: "#FFFFFF",

  textSecondary: "#C0C0C0",
  textBody: "#E2E2E2",

  textMuted: "#949494",
  textHighlight: "#E7C27A",
  sectionSubtitle: "#CBBFA6",
  barIdle: "#9C8F79",
  barActive: "#E7C27A",
  card: "#1B1B1B",
  goldBright: "#F6D79B",
  cream: "#F5D9A8",
  goldWash: "rgba(204,156,83,0.13)",
  goldHairline: "rgba(204,156,83,0.22)",
  goldBorder: "#8A6B3C",
  goldRim: "#8A6B3C",
  goldRimStrong: "rgba(204,156,83,0.60)",
  glass: "rgba(0,0,0,0.45)",
  glassDeep: "rgba(0,0,0,0.62)",
  onImage: "#FFFFFF",
  mediaBackdrop: "#000000",
  arcanaBlue: "#3B82F6",
  emblemBlue: "#175E9E",
  inkNavy: "#14213D",
  inkOnLight: "#1A1A1A",
  inkDeep: "#111827",
  successBright: "#4ADE80",
  dangerDeep: "#B93A3A",
  youtubeRed: "#FF0000",
  onImageGold: "#F6D79B",
  onImageCream: "#F3E6CB",
  onImageCreamDim: "#EDE7DA",
  onImageMuted: "#CFC6B4",
  scrim: ["transparent", "rgba(0,0,0,0.45)", "rgba(0,0,0,0.88)"],
  scrimSoft: ["transparent", "rgba(0,0,0,0.34)"],
  scrimStrong: ["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.92)"],
  scrimDeep: ["transparent", "rgba(0,0,0,0.72)", "rgba(0,0,0,0.96)"],
  scrimHero: ["transparent", "rgba(0,0,0,0.10)", "rgba(0,0,0,0.46)", "rgba(0,0,0,0.74)"],
  // النص المحروق في أرت السلايد اتشال من الصورة نفسها، فالسكريم بقى خفيف
  // وبيدّي عمق بسيط للنص من غير ما يغطي الأرت — البطل ووشه بيبانوا كاملين.
  scrimArtText: [
    "rgba(26,17,8,0.60)",
    "rgba(26,17,8,0.52)",
    "rgba(26,17,8,0.38)",
    "rgba(26,17,8,0.16)",
    "rgba(26,17,8,0.00)",
    "transparent",
  ],
  onImageBright: "#FDF0D2",
  onImageBody: "#E8DCC2",
  inkPill: "rgba(20,17,12,0.65)",
  textShadowInk: "rgba(0,0,0,0.9)",
  ctaGradientOnImage: ["#FFE3A3", "#E7C27A", "#CC9C53"],
  titleGradientOnImage: ["#FFF3D6", "#E8C47A", "#CC9C53"],
  paperVeil: "rgba(246,240,228,0.45)",
  neonRing: ["#CC9C53", "#2E9BFF", "#CC9C53", "#8FDCFF", "#CC9C53"],
  goldDiscGradient: ["#F6D79B", "#E7C27A", "#A97835"],
  discGlyph: "#241804",
  barGradient: ["#191309", "#0B0906"],
  headerTagline: "#FFFFFF",
  shadowInk: "#000000",
  onImageSoft: "#F5D9A8",
  onImageDim: "#CFC6B4",
  hairlineOnImage: "rgba(255,255,255,0.10)",
  hairlineOnImageStrong: "rgba(255,255,255,0.40)",
  wordmarkGradient: ["#F6F0E4", "#EAD9B8"],
  wordmarkGradientStrong: ["#E8C47A", "#CC9C53", "#9A6B2F"],
  ctaGradient: ["#FFE3A3", "#E7C27A", "#CC9C53"],
  titleGradient: ["#FFF3D6", "#E8C47A", "#CC9C53"],
  placeholder: "#8A8A8A",
  link: "#E7C27A",
  onDisabled: "#8A8A8A",

  border: "#3D3D3D",

  separator: "#2B2B2B",
  inputBorder: "#6E6E6E",

  primaryGradient: ["#F6D79B", "#E7C27A", "#CC9C53"],

  cardGradient: ["#2A2A2A", "#212121"],
  badgeBackground: "#2C2417",
  badgeBorder: "#CC9C53",

  success: "#41C97A",
  onSuccess: "#0B2417",
  warning: "#F4B942",
  error: "#FF5D5D",
  errorWash: "rgba(255,93,93,0.07)",
  errorBorder: "rgba(255,93,93,0.30)",
  successWash: "rgba(65,201,122,0.12)",
  infoWash: "rgba(93,169,233,0.12)",
  onError: "#2B0D0D",
  info: "#5DA9E9",
  channelBlue: "#8FD6FF",
  disabled: "#2E2E2E",
  skeleton: "#252525",
  skeletonHighlight: "#333333",
  primarySoft: "rgba(204,156,83,0.14)",

  overlay: "rgba(0,0,0,0.35)",
  backdrop: "rgba(0,0,0,0.72)",

  backgroundImage: null,

  contentOverlay: "rgba(20,20,20,0.88)",
};

export const lightColors: ThemeColors = {
  tierS: "#84620D",
  tierA: "#3A7424",
  tierB: "#A25115",
  tierC: "#5F5F5F",
  primary: "#815820",
  primaryLight: "#D6B477",
  primaryDark: "#704A1D",
  onPrimary: "#FFFFFF",
  nameAdmin: "#B42332",
  nameAdminOnImage: "#E0564C",
  nameModerator: "#B42332",
  nameStreamer: "#805600",
  nameCreator: "#805600",
  nameShopStart: "#1A62B8",
  nameShopEnd: "#17579F",

  primaryFill: "#E7C27A",
  onPrimaryFill: "#1A1408",
  selectedFill: "#E7C27A",
  onSelectedFill: "#1A1408",

  accent: "#815820",
  onAccent: "#FFFFFF",
  whatsapp: "#25D366",
  onWhatsapp: "#06281A",

  background: "#F6F0E4",
  backgroundSecondary: "#EFE6D4",

  surface: "#FFFDF8",
  surfaceElevated: "#FAF5EA",

  navbar: "#F6F0E4",
  inputBackground: "#FFFDF8",

  textPrimary: "#1A2230",
  textSecondary: "#596273",
  textBody: "#3A4350",
  textMuted: "#5D6878",
  textHighlight: "#815820",
  sectionSubtitle: "#6B5B44",
  barIdle: "#6E6047",
  barActive: "#815820",
  card: "#FFFDF8",
  goldBright: "#7F5827",
  cream: "#815820",
  goldWash: "rgba(143,100,44,0.10)",
  goldHairline: "rgba(143,100,44,0.20)",
  goldBorder: "rgba(143,100,44,0.28)",
  goldRim: "rgba(143,100,44,0.40)",
  goldRimStrong: "rgba(143,100,44,0.55)",
  glass: "rgba(0,0,0,0.45)",
  glassDeep: "rgba(0,0,0,0.62)",
  onImage: "#FFFFFF",
  mediaBackdrop: "#000000",
  arcanaBlue: "#3B82F6",
  emblemBlue: "#175E9E",
  inkNavy: "#14213D",
  inkOnLight: "#1A1A1A",
  inkDeep: "#111827",
  successBright: "#4ADE80",
  dangerDeep: "#B93A3A",
  youtubeRed: "#FF0000",
  onImageGold: "#F6D79B",
  onImageCream: "#F3E6CB",
  onImageCreamDim: "#EDE7DA",
  onImageMuted: "#CFC6B4",
  scrim: ["transparent", "rgba(0,0,0,0.45)", "rgba(0,0,0,0.88)"],
  scrimSoft: ["transparent", "rgba(0,0,0,0.34)"],
  scrimStrong: ["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.92)"],
  scrimDeep: ["transparent", "rgba(0,0,0,0.72)", "rgba(0,0,0,0.96)"],
  scrimHero: ["transparent", "rgba(0,0,0,0.10)", "rgba(0,0,0,0.46)", "rgba(0,0,0,0.74)"],
  // النص المحروق في أرت السلايد اتشال من الصورة نفسها، فالسكريم بقى خفيف
  // وبيدّي عمق بسيط للنص من غير ما يغطي الأرت — البطل ووشه بيبانوا كاملين.
  scrimArtText: [
    "rgba(26,17,8,0.60)",
    "rgba(26,17,8,0.52)",
    "rgba(26,17,8,0.38)",
    "rgba(26,17,8,0.16)",
    "rgba(26,17,8,0.00)",
    "transparent",
  ],
  onImageBright: "#FDF0D2",
  onImageBody: "#E8DCC2",
  inkPill: "rgba(20,17,12,0.65)",
  textShadowInk: "rgba(0,0,0,0.9)",
  ctaGradientOnImage: ["#FFE3A3", "#E7C27A", "#CC9C53"],
  titleGradientOnImage: ["#FFF3D6", "#E8C47A", "#CC9C53"],
  paperVeil: "rgba(246,240,228,0.45)",
  neonRing: ["#8F642C", "#E8B34B", "#8F642C", "#2E9BFF", "#8F642C"],
  goldDiscGradient: ["#F6D79B", "#E7C27A", "#A97835"],
  discGlyph: "#241804",
  barGradient: ["#F6F0E4", "#EFE6D4"],
  headerTagline: "#4A3A22",
  shadowInk: "#000000",
  onImageSoft: "#F5D9A8",
  onImageDim: "#CFC6B4",
  hairlineOnImage: "rgba(255,255,255,0.10)",
  hairlineOnImageStrong: "rgba(255,255,255,0.40)",
  wordmarkGradient: ["#A97835", "#8F642C"],
  wordmarkGradientStrong: ["#8F642C", "#704A1D", "#5C3A16"],
  ctaGradient: ["#D6B477", "#C39A5A", "#A97835"],
  titleGradient: ["#8F642C", "#704A1D", "#5C3A16"],
  placeholder: "#6E6557",
  link: "#815820",
  onDisabled: "#8A8272",

  border: "#C9BEAA",
  separator: "#E1D8C9",
  inputBorder: "#9C8D74",

  primaryGradient: ["#D6B477", "#815820", "#704A1D"],

  cardGradient: ["#FFFDF8", "#F6F0E4"],

  badgeBackground: "#F2E5C7",
  badgeBorder: "#8F642C",

  success: "#1E6B41",
  onSuccess: "#FFFFFF",
  warning: "#7E5410",
  error: "#B0363C",
  errorWash: "rgba(194,63,69,0.08)",
  errorBorder: "rgba(194,63,69,0.30)",
  successWash: "rgba(35,122,75,0.10)",
  infoWash: "rgba(29,111,184,0.10)",
  onError: "#FFFFFF",
  info: "#175E9E",
  channelBlue: "#1F6AAE",
  disabled: "#E7DFCE",
  skeleton: "#EFE6D4",
  skeletonHighlight: "#FAF5EA",
  primarySoft: "rgba(143,100,44,0.12)",

  overlay: "rgba(0,0,0,0.10)",
  backdrop: "rgba(0,0,0,0.45)",

  backgroundImage: null,

  contentOverlay: "rgba(255,253,248,0.96)",
};
