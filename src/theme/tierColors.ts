import { ThemeColors } from "./theme";

export function getTierColor(tier: string | null | undefined, theme: ThemeColors): string {
  switch (tier) {
    case "S": return theme.tierS;
    case "A": return theme.tierA;
    case "B": return theme.tierB;
    case "C": return theme.tierC;
    default: return theme.textMuted;
  }
}
