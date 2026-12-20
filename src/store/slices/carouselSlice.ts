import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { CACHE_KEYS, readCache, saveCache } from "../../lib/offlineCache";
import { cacheImageOnView } from "../../lib/imageCache";

export interface CarouselItem {
  id: string;
  created_at: string;
  updated_at: string;

  title: string;
  subtitle: string | null;

  image_url: string;

  action_type: "none" | "navigate" | "url";
  action_value: string | null;

  badge_text: string | null;
  button_text: string | null;

  /** سطور قصيرة تحت العنوان، بتيجي من محرر الأدمن. */
  bullets: string[] | null;

  /** مكان الزرار على الصورة: ركنه الأعلى الشمال، نسبة من الكارت. */
  button_x: number | null;
  button_y: number | null;

  /** 1 لما الشريحة تتألف من المحرر الجديد. أقل من كده = صف قديم. */
  design_version: number | null;

  priority: number;

  start_date: string | null;
  end_date: string | null;

  is_active: boolean;
}

interface CarouselState {
  data: CarouselItem[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

const initialState: CarouselState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
};
export const fetchCarousel = createAsyncThunk(
  "carousel/fetchCarousel",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase
      .from("carousel_items")
      .select("*")
      .eq("is_active", true)
      .order("priority", { ascending: false });

    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    const carousel = (data ?? []) as CarouselItem[];

    // الكاش: قراءة كاملة بتحل محل المحفوظ، والتحديث الجزئي بيتدمج معاه بنفس
    // منطق الـreducer (بالـid) — عشان الكاش مايفضلش فاضي على الأجهزة اللي
    // عدّت خطوة التحميل الأول خلاص ومابتقراش قراءة كاملة تاني.
    // وبننزّل صور كل الشرائح مش الشريحة الظاهرة بس: الكاروسيل بيرسم شريحة أو
    // اتنين، فالباقي كان بيفضل من غير صورة محلية.
    if (carousel.length > 0) {
      void (async () => {
        let merged = carousel;
        if (lastSyncTimestamp) {
          const cached = await readCache<CarouselItem[]>(CACHE_KEYS.carousel);
          if (cached && cached.length > 0) {
            const byId = new Map(cached.map((item) => [item.id, item]));
            carousel.forEach((item) => byId.set(item.id, item));
            merged = Array.from(byId.values());
          }
        }
        await saveCache(CACHE_KEYS.carousel, merged);
        merged.forEach((item) => cacheImageOnView(item.image_url));
      })();
    }

    return {
      carousel,
      syncTime: new Date().toISOString(),
    };
  },
);

/**
 * بتحمّل آخر شرائح محفوظة قبل أي شبكة. بتتنادى مرة عند بداية التطبيق، فالفتح
 * البارد أو من غير نت بيعرض نفس الشرائح اللي شافها المستخدم آخر مرة.
 *
 * ولو الكاش فاضي (جهاز لسه ماعملش قراءة كاملة — الأجهزة القديمة بتقرا قراءة
 * جزئية بس) بتعمل قراءة كاملة مرة واحدة عشان الكاش يتملا.
 */
/**
 * نفس اللي تحت بالظبط بس **كاش فقط** ومن غير أي شبكة. دي اللي بتستنى عند
 * بوابة التشغيل: الشاشة الرئيسية لازم تلاقي الشرائح موجودة في الستور أول ما
 * تتفتح، وإلا بترسم سكلتون لحظة الفتح رغم إن الكاش مليان.
 */
export const hydrateCarouselCacheOnly = createAsyncThunk(
  "carousel/hydrateCache",
  async (_: void) => {
    const cached = await readCache<CarouselItem[]>(CACHE_KEYS.carousel);
    if (cached && cached.length > 0) {
      cached.forEach((item) => cacheImageOnView(item.image_url));
      return cached;
    }
    return [] as CarouselItem[];
  },
);

export const hydrateCarouselFromCache = createAsyncThunk(
  "carousel/hydrate",
  async (_: void, { dispatch }) => {
    const cached = await readCache<CarouselItem[]>(CACHE_KEYS.carousel);
    if (cached && cached.length > 0) {
      cached.forEach((item) => cacheImageOnView(item.image_url));
      return cached;
    }
    try {
      const fresh = await dispatch(fetchCarousel(null)).unwrap();
      return fresh.carousel;
    } catch {
      return [] as CarouselItem[];
    }
  },
);

const carouselSlice = createSlice({
  name: "carousel",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCarousel.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })

      .addCase(fetchCarousel.fulfilled, (state, action) => {
        state.status = "succeeded";

        const carouselMap = new Map(state.data.map((item) => [item.id, item]));

        action.payload.carousel.forEach((item) => {
          carouselMap.set(item.id, item);
        });

        state.data = Array.from(carouselMap.values());

        state.lastSync = action.payload.syncTime;
        state.error = null;
      })

      .addCase(fetchCarousel.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "Unknown Error";
      })

      // الكاش بيملا الفراغ بس: لو الشبكة رجّعت شرائح خلاص، اللي في الذاكرة
      // هو الأحدث ومش بنستبدله بحاجة أقدم.
      .addCase(hydrateCarouselCacheOnly.fulfilled, (state, action) => {
        if (state.data.length > 0 || action.payload.length === 0) return;
        state.data = action.payload;
        if (state.status === "idle") state.status = "succeeded";
      })
      .addCase(hydrateCarouselFromCache.fulfilled, (state, action) => {
        if (state.data.length > 0 || action.payload.length === 0) return;
        state.data = action.payload;
        if (state.status === "idle") state.status = "succeeded";
      });
  },
});
export default carouselSlice.reducer;
