import { ThemeColors } from "./theme";

export function getTierColor(tier: string | null | undefined, theme: ThemeColors): string {
  switch (tier) {
    case "S":
      return theme.tierS;
    case "A":
      return theme.tierA;
    case "B":
      return theme.tierB;
    case "C":
      return theme.tierC;
    default:
      return theme.textMuted;
  }
}

/** لون النص اللي يقرا فوق لون التيير نفسه (بادج معبّى بلون التيير). */
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  if (h.length < 6) return 0.5;
  const channel = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

export function getTierTextColor(tier: string | null | undefined, theme: ThemeColors): string {
  return luminance(getTierColor(tier, theme)) > 0.25 ? "#111111" : "#FFFFFF";
}
