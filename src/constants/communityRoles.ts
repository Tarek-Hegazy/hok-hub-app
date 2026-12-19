import { darkColors, lightColors } from "../theme/theme";
import { getAccountTypeNameColorsFromStyles } from "../services/accountTypeStyles";

export type CommunityColorAccountType =
  "ADMIN" | "MODERATOR" | "STREAMER" | "CONTENT_CREATOR" | "SHOP_OWNER";

// لون اسم المستخدم بيتحدد من نوع الحساب، وكل الألوان جاية من الثيم عشان
// كل شاشة بترسم اسم مستخدم تقرأ من نفس المكان.
const paletteFor = (darkMode: boolean) => (darkMode ? darkColors : lightColors);

export const ACCOUNT_TYPE_NAME_COLORS: Record<CommunityColorAccountType, string[]> = {
  STREAMER: [lightColors.nameStreamer],
  CONTENT_CREATOR: [lightColors.nameCreator],
  SHOP_OWNER: [lightColors.nameShopStart, lightColors.nameShopEnd],
  MODERATOR: [lightColors.nameModerator],
  ADMIN: [lightColors.nameAdmin],
};

export function getAccountTypeNameColors(
  accountType: CommunityColorAccountType,
  darkMode: boolean,
): string[] {
  // الألوان بتيجي من جدول account_type_styles (مع كاش)، ولو مش متاح بترجع للثيم.
  const fromServer = getAccountTypeNameColorsFromStyles(accountType, darkMode);
  if (fromServer?.length) return fromServer;
  const palette = paletteFor(darkMode);
  switch (accountType) {
    case "STREAMER":
      return [palette.nameStreamer];
    case "CONTENT_CREATOR":
      return [palette.nameCreator];
    case "SHOP_OWNER":
      return [palette.nameShopStart, palette.nameShopEnd];
    case "MODERATOR":
      return [palette.nameModerator];
    case "ADMIN":
      return [palette.nameAdmin];
    default:
      return [palette.textPrimary];
  }
}

export const ACCOUNT_TYPE_LABELS: Record<CommunityColorAccountType, string> = {
  STREAMER: "ستريمر",
  CONTENT_CREATOR: "صانع محتوى",
  SHOP_OWNER: "متجر",
  MODERATOR: "إدارة",
  ADMIN: "إدارة",
};

const ACCOUNT_TYPE_DISPLAY_LABELS: Record<string, string> = {
  USER: "لاعب / عضو",
  ADMIN: "إدارة",
  MODERATOR: "مشرف",
  STREAMER: "ستريمر",
  CONTENT_CREATOR: "صانع محتوى",
  STORE_OWNER: "صاحب متجر",
  SHOP_OWNER: "صاحب متجر",
};

export function getAccountTypeDisplayLabel(accountType: unknown): string {
  const normalized = String(accountType ?? "USER")
    .trim()
    .toUpperCase();
  return ACCOUNT_TYPE_DISPLAY_LABELS[normalized] ?? normalized.replace(/_/g, " ");
}

export function getCommunityAccountType(accountType: unknown): CommunityColorAccountType | null {
  const normalized = String(accountType ?? "").toUpperCase();
  const role = normalized === "STORE_OWNER" ? "SHOP_OWNER" : normalized;
  return Object.prototype.hasOwnProperty.call(ACCOUNT_TYPE_LABELS, role)
    ? (role as CommunityColorAccountType)
    : null;
}

function relativeLuminance(color: string): number | null {
  const match = color.match(/^#([\da-f]{3}|[\da-f]{6})$/i);
  if (!match) return null;
  const hex = match[1].length === 3 ? [...match[1]].map((part) => part + part).join("") : match[1];
  const channels = [0, 2, 4]
    .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function getAccessibleNameColors(
  colors: string[] | null | undefined,
  background: string,
  fallback: string,
): string[] {
  if (!colors?.length) return [fallback];
  const backgroundLuminance = relativeLuminance(background);
  if (backgroundLuminance === null) return colors;
  const readable = colors.every((color) => {
    const luminance = relativeLuminance(color);
    if (luminance === null) return false;
    const contrast =
      (Math.max(luminance, backgroundLuminance) + 0.05) /
      (Math.min(luminance, backgroundLuminance) + 0.05);
    return contrast >= 4.5;
  });
  return readable ? colors : [fallback];
}

export interface CommunityAuthor {
  id: string;
  username: string;
  avatar_url: string | null;
  active_background_id?: string | null;
  account_type: string | null;
  short_id: string | null;
  tags: { main_hero_id?: string | null; roles?: string[] | null } | null;
  highest_rank_id: string | null;
  rank: {
    id: string;
    name_ar: string;
    name_en: string;
    badge_url: string | null;
    tier_order: number;
    accent_color: string;
  } | null;
  favorite_hero: { id: string; name?: { ar?: string } } | null;
  country?: string | null;
}
