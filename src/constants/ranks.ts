export const HOK_RANKS = [
  {
    rank_key: "bronze",
    tier_order: 1,
    name_ar: "البرونزي",
    name_en: "Bronze",
    accent_color: "#A66F4D",
  },
  {
    rank_key: "silver",
    tier_order: 2,
    name_ar: "الفضي",
    name_en: "Silver",
    accent_color: "#B9C1CC",
  },
  { rank_key: "gold", tier_order: 3, name_ar: "الذهبي", name_en: "Gold", accent_color: "#E7B847" },
  {
    rank_key: "platinum",
    tier_order: 4,
    name_ar: "البلاتيني",
    name_en: "Platinum",
    accent_color: "#56B88C",
  },
  {
    rank_key: "diamond",
    tier_order: 5,
    name_ar: "الماسي",
    name_en: "Diamond",
    accent_color: "#47B7D7",
  },
  {
    rank_key: "master",
    tier_order: 6,
    name_ar: "أستاذ",
    name_en: "Master",
    accent_color: "#4E78D0",
  },
  {
    rank_key: "grandmaster",
    tier_order: 7,
    name_ar: "أستاذ كبير",
    name_en: "Grandmaster",
    accent_color: "#8056CC",
  },
  {
    rank_key: "mythic",
    tier_order: 8,
    name_ar: "أسطوري",
    name_en: "Mythic",
    accent_color: "#C74BDB",
  },
  { rank_key: "epic", tier_order: 9, name_ar: "ملحمي", name_en: "Epic", accent_color: "#F05B9C" },
  {
    rank_key: "legend",
    tier_order: 10,
    name_ar: "خالد",
    name_en: "Legend",
    accent_color: "#E94F43",
  },
] as const;

export type RankKey = (typeof HOK_RANKS)[number]["rank_key"];

/** Local shape of an active public.hok_ranks row consumed by the app. */
export interface HokRank {
  id: string;
  rank_key: RankKey | string;
  tier_order: number;
  name_ar: string;
  name_en: string;
  accent_color: string;
  badge_url: string | null;
}

export const FALLBACK_RANKS: HokRank[] = HOK_RANKS.map((rank) => ({
  ...rank,
  id: rank.rank_key,
  badge_url: null,
}));
