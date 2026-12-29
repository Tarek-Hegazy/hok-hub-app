import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { loadVersionedDataset } from "../../lib/datasetVersion";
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

/**
 * hok_ranks مالوش trigger على updated_at، فمفيش بصمة نسخة موثوقة. بدل ما ينزل
 * مع كل شاشة (الحساب، الإعدادات، الألعاب)، بينزل مرة واحدة في الفتحة: أول
 * شاشة تطلبه بتنزّله، والباقي بيقرا من المخزن.
 */
let ranksFetchedThisSession = false;

export const fetchRanks = createAsyncThunk(
  "ranks/fetchRanks",
  // بإصدار: بصمة الرتب الأول، وتنزيل بس لو اتغيّرت، واستبدال كامل — الرتبة
  // اللي تتقفل أو تتشال بتختفي من الجهاز. لو الشبكة فشلت بنرجع للقايمة
  // الاحتياطية بدل ما نمسح اللي معانا.
  async (_: void, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; items: unknown[] }>
    )["ranks"];
    if (ranksFetchedThisSession && (current?.items?.length ?? 0) > 0) {
      return { items: current.items as never[], version: current.datasetVersion, unchanged: true };
    }
    ranksFetchedThisSession = true;
    try {
      const load = await loadVersionedDataset<HokRank>({
        table: "hok_ranks",
        select: "*",
        // hok_ranks مالوش trigger لـupdated_at: نزّل كل مرة واستبدل.
        fingerprint: "none",
        filters: [{ column: "is_active", value: true }],
        order: { column: "tier_order", ascending: true },
        knownVersion: current?.datasetVersion ?? null,
        knownRows: current?.items.length ?? 0,
        normalize: (rows) =>
          (rows as unknown as RankRow[])
            .map(normalizeRank)
            .sort((a, b) => a.tier_order - b.tier_order),
      });
      return { items: load.rows, version: load.version, unchanged: load.unchanged };
    } catch {
      return { items: FALLBACK_RANKS as HokRank[], version: null, unchanged: false };
    }
  },
);

const ranksSlice = createSlice({
  name: "ranks",
  initialState: {
    items: FALLBACK_RANKS as HokRank[],
    status: "idle" as "idle" | "loading" | "succeeded",
    /** بصمة إصدار الرتب على السيرفر (عدد الصفوف:آخر updated_at). */
    datasetVersion: null as string | null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchRanks.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchRanks.fulfilled, (state, action) => {
        state.status = "succeeded";
        if (action.payload.unchanged) return;
        state.items = action.payload.items;
        state.datasetVersion = action.payload.version;
      });
  },
});

export default ranksSlice.reducer;
