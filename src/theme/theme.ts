export interface ThemeColors {
  // Primary
  primary: string;
  primaryLight: string;
  primaryDark: string;

  // Tier colors use the existing HeroDetail palette as canonical: it was the
  // only source with distinct S/A/B/C values; list colors were generic status colors.
  tierS: string;
  tierA: string;
  tierB: string;
  tierC: string;

  // Secondary
  accent: string;
  whatsapp: string;

  // Backgrounds
  background: string;
  surface: string;
  surfaceElevated: string;
  navbar: string;

  // Text
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textHighlight: string;

  // Borders
  border: string;
  separator: string;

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

  // Overlay
  overlay: string;
  backdrop: string;

  // Background image
  backgroundImage: string | null;

  backgroundSecondary: string;
  contentOverlay: string;
}

export const darkColors: ThemeColors = {
  tierS: "#D4A84F",
  tierA: "#6DBB4F",
  tierB: "#E38B3D",
  tierC: "#8B8B8B",
  primary: "#CC9C53",
  primaryLight: "#E7C27A",
  primaryDark: "#A97835",

  accent: "#D9B87C",
  whatsapp: "#25D366",
  background: "#111111",

  backgroundSecondary: "#171717",

  surface: "#1D1D1D",

  surfaceElevated: "#252525",

  navbar: "#141414",

  textPrimary: "#FFFFFF",

  textSecondary: "#C0C0C0",

  textMuted: "#8A8A8A",
  textHighlight: "#E7C27A",

  border: "#333333",

  separator: "#2B2B2B",

  primaryGradient: ["#E7C27A", "#CC9C53", "#A97835"],

  cardGradient: ["#252525", "#1D1D1D"],
  badgeBackground: "#2C2417",
  badgeBorder: "#CC9C53",

  success: "#41C97A",
  warning: "#F4B942",
  error: "#FF5D5D",

  overlay: "rgba(0,0,0,0.35)",
  backdrop: "rgba(0,0,0,0.72)",

  backgroundImage: null,

  contentOverlay: "rgba(20,20,20,0.88)",
};

export const lightColors: ThemeColors = {
  tierS: "#D4A84F",
  tierA: "#6DBB4F",
  tierB: "#E38B3D",
  tierC: "#8B8B8B",
  primary: "#8F642C",
  primaryLight: "#D6B477",
  primaryDark: "#704A1D",

  accent: "#8F642C",
  whatsapp: "#25D366",

  background: "#F6F0E4",
  backgroundSecondary: "#EFE6D4",

  surface: "#FFFDF8",
  surfaceElevated: "#FAF5EA",

  navbar: "#FFFDF8",

  textPrimary: "#1A2230",
  textSecondary: "#596273",
  textMuted: "#5D6878",
  textHighlight: "#815820",

  border: "#C9BEAA",
  separator: "#E1D8C9",

  primaryGradient: ["#D6B477", "#8F642C", "#704A1D"],

  cardGradient: ["#FFFDF8", "#F6F0E4"],

  badgeBackground: "#F2E5C7",
  badgeBorder: "#8F642C",

  success: "#237A4B",
  warning: "#936314",
  error: "#C23F45",

  overlay: "rgba(0,0,0,0.10)",
  backdrop: "rgba(0,0,0,0.45)",

  backgroundImage: null,

  contentOverlay: "rgba(255,253,248,0.96)",
};
