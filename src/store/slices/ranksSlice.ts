import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { FALLBACK_RANKS, HokRank } from "../../constants/ranks";

interface RankRow {
  id?: string | number | null;
  rank_key?: string | null;
  key?: string | null;
  slug?: string | null;
  tier_order?: number | null;
  name_ar?: string | null;
  name_en?: string | null;
  arabic_name?: string | null;
  english_name?: string | null;
  accent_color?: string | null;
  color?: string | null;
  badge_url?: string | null;
  is_active?: boolean | null;
}

function normalizeRank(row: RankRow): HokRank {
  const sourceKey = row.rank_key ?? row.key ?? row.slug ?? row.name_en ?? row.english_name ?? "";
  const key = String(sourceKey).toLowerCase().replace(/\s+/g, "");
  const fallback =
    FALLBACK_RANKS.find((rank) => rank.rank_key === key) ??
    FALLBACK_RANKS.find((rank) => String(row.id) === rank.id) ??
    FALLBACK_RANKS[0];

  return {
    id: row.id == null ? String(sourceKey || fallback.id) : String(row.id),
    rank_key: key || fallback.rank_key,
    tier_order: row.tier_order ?? fallback.tier_order,
    name_ar: row.name_ar ?? row.arabic_name ?? fallback.name_ar,
    name_en: row.name_en ?? row.english_name ?? fallback.name_en,
    accent_color: row.accent_color ?? row.color ?? fallback.accent_color,
    badge_url: row.badge_url || null,
  };
}

export const fetchRanks = createAsyncThunk("ranks/fetchRanks", async () => {
  try {
    const { data, error } = await supabase
      .from("hok_ranks")
      .select("*")
      .eq("is_active", true)
      .order("tier_order", { ascending: true });

    if (error || !data?.length) return FALLBACK_RANKS;
    return (data as RankRow[]).map(normalizeRank).sort((a, b) => a.tier_order - b.tier_order);
  } catch {
    return FALLBACK_RANKS;
  }
});

const ranksSlice = createSlice({
  name: "ranks",
  initialState: {
    items: FALLBACK_RANKS as HokRank[],
    status: "idle" as "idle" | "loading" | "succeeded",
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchRanks.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchRanks.fulfilled, (state, action) => {
        state.items = action.payload;
        state.status = "succeeded";
      });
  },
});

export default ranksSlice.reducer;
