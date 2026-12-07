export interface ThemeColors {
  // Primary
  primary: string;
  primaryLight: string;
  primaryDark: string;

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
  primary: "#CC9C53",
  primaryLight: "#E7C27A",
  primaryDark: "#A97835",

  accent: "#CC9C53",
  whatsapp: "#25D366",

  background: "#F3F6FB",
  backgroundSecondary: "#EEF3F9",

  surface: "#FFFFFF",
  surfaceElevated: "#F8FAFD",

  navbar: "#FFFFFF",

  textPrimary: "#1A2230",
  textSecondary: "#596273",
  textMuted: "#8B95A5",
  textHighlight: "#A97835",

  border: "#D7DEE8",
  separator: "#E7ECF3",

  primaryGradient: ["#EFD49C", "#CC9C53", "#B8843B"],

  cardGradient: ["#FFFFFF", "#F8FAFD"],

  badgeBackground: "#FFF1D8",
  badgeBorder: "#CC9C53",

  success: "#41C97A",
  warning: "#F4B942",
  error: "#FF5D5D",

  overlay: "rgba(0,0,0,0.10)",
  backdrop: "rgba(0,0,0,0.45)",

  backgroundImage:
    "https://i.postimg.cc/L8y2hB9h/Gemini-Generated-Image-7u3a5s7u3a.png",

  contentOverlay: "rgba(255,255,255,0.72)",
};
