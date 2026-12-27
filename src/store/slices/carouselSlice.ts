import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { CACHE_KEYS } from "../../lib/offlineCache";
import {
  loadVersionedDataset,
  readVersionedCache,
  saveVersionedCache,
} from "../../lib/datasetVersion";
import { cacheImageOnView, primeImageCacheIndex } from "../../lib/imageCache";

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
  /** بصمة إصدار الشرائح على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
}

const initialState: CarouselState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
  datasetVersion: null,
};
/** بصمة محتوى الشرائح: بنقارن بيها اللي جاي من السيرفر باللي معروض، عشان
 *  ما نستبدلش نفس المحتوى ونعمل وميض/إعادة رسم من غير داعي. */
function carouselSignature(items: CarouselItem[]): string {
  return items
    .map((item) => `${item.id}:${item.image_url ?? ""}:${item.title ?? ""}:${item.priority ?? ""}`)
    .join("|");
}

export const fetchCarousel = createAsyncThunk(
  "carousel/fetchCarousel",
  // بإصدار: بنسأل عن بصمة الشرائح الأول، وبننزّل بس لو اتغيّرت. الاستبدال
  // كامل، فالشريحة اللي الأدمن قفلها أو شالها بتختفي من الجهاز.
  async (_lastSync: string | null, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; data: unknown[] }>
    )["carousel"];
    const load = await loadVersionedDataset<CarouselItem>({
      table: "carousel_items",
      select: "*",
      filters: [{ column: "is_active", value: true }],
      order: { column: "priority", ascending: false },
      knownVersion: current?.datasetVersion ?? null,
      knownRows: current?.data.length ?? 0,
    });

    // بننزّل صور كل الشرائح مش الشريحة الظاهرة بس: الكاروسيل بيرسم شريحة أو
    // اتنين، فالباقي كان بيفضل من غير صورة محلية.
    // الشريحة اللي ليها بداية/نهاية بتظهر في ميعادها وتختفي لوحدها بعد
    // النهاية — نفس فكرة المعدة الموسمية، من غير خطوة يدوية.
    const now = Date.now();
    const rows = load.rows.filter((item) => {
      const starts = item.start_date ? Date.parse(item.start_date) : NaN;
      const ends = item.end_date ? Date.parse(item.end_date) : NaN;
      if (!Number.isNaN(starts) && starts > now) return false;
      if (!Number.isNaN(ends) && ends <= now) return false;
      return true;
    });

    if (!load.unchanged && rows.length) {
      void (async () => {
        await saveVersionedCache(CACHE_KEYS.carousel, load.version, rows);
        rows.forEach((item) => cacheImageOnView(item.image_url));
      })();
    }

    return {
      carousel: rows,
      version: load.version,
      unchanged: load.unchanged,
      signature: carouselSignature(rows),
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
    const cached = await readVersionedCache<CarouselItem>(CACHE_KEYS.carousel);
    if (cached?.rows.length) {
      cached.rows.forEach((item) => cacheImageOnView(item.image_url));
      // قبل الرسم: نخلي مسارات الصور المحلية معروفة عشان الشرائح ترسم من
      // الملف المحلي من أول فريم بدل ما تستنى الشبكة.
      await primeImageCacheIndex(cached.rows.map((item) => item.image_url));
      return cached.rows;
    }
    return [] as CarouselItem[];
  },
);

export const hydrateCarouselFromCache = createAsyncThunk(
  "carousel/hydrate",
  async (_: void, { dispatch }) => {
    const cached = await readVersionedCache<CarouselItem>(CACHE_KEYS.carousel);
    if (cached?.rows.length) {
      cached.rows.forEach((item) => cacheImageOnView(item.image_url));
      await primeImageCacheIndex(cached.rows.map((item) => item.image_url));
      return cached.rows;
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
        state.error = null;
        // نفس البصمة: مفيش تنزيل ومفيش تغيير.
        if (action.payload.unchanged) return;
        // نفس المحتوى المعروض؟ بنحدّث الإصدار بس من غير ما نلمس المصفوفة —
        // الاستبدال بنفس القيم كان بيعمل إعادة رسم/وميض في الكاروسيل أول فتحة.
        const sameContent =
          action.payload.signature === carouselSignature(state.data) && state.data.length > 0;
        if (!sameContent) state.data = action.payload.carousel;
        state.datasetVersion = action.payload.version;
        state.lastSync = action.payload.syncTime;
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
