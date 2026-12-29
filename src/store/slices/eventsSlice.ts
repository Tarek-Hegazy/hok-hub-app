// src/store/slices/eventsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { loadVersionedDataset } from "../../lib/datasetVersion";

// 1. تعريف شكل بيانات الحدث
export interface AppEvent {
  event_key: string;
  is_active: boolean;
  multiplier: number;
  badge_text: string | null;
  ends_at: string | null;
}

// 2. تعريف شكل الحالة
interface EventsState {
  activeEvents: AppEvent[];
  status: "idle" | "loading" | "succeeded" | "failed";
  /** بصمة إصدار الأحداث على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
}

const initialState: EventsState = {
  activeEvents: [],
  status: "idle",
  datasetVersion: null,
};

// 3. دالة لجلب الأحداث النشطة فقط
/**
 * app_promotions مفيهوش updated_at ولا trigger، فمفيش بصمة نسخة: بينزل مرة
 * واحدة في الفتحة بدل كل ما شاشة/إعادة اتصال تطلبه.
 */
let eventsFetchedThisSession = false;

export const fetchActiveEvents = createAsyncThunk(
  "events/fetchActive",
  // بإصدار: بصمة الأحداث المفعلة، وتنزيل بس لو اتغيّرت، واستبدال كامل.
  async (_: void, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; activeEvents: unknown[] }>
    )["events"];
    if (eventsFetchedThisSession && (current?.activeEvents?.length ?? 0) > 0) {
      return {
        events: current.activeEvents as never[],
        version: current.datasetVersion,
        unchanged: true,
      };
    }
    eventsFetchedThisSession = true;
    const load = await loadVersionedDataset<AppEvent>({
      table: "app_promotions",
      select: "*",
      // app_promotions مفيهوش عمود updated_at أصلًا: نزّل كل مرة واستبدل.
      fingerprint: "none",
      filters: [{ column: "is_active", value: true }],
      knownVersion: current?.datasetVersion ?? null,
      knownRows: current?.activeEvents.length ?? 0,
    });
    return { events: load.rows, version: load.version, unchanged: load.unchanged };
  },
);

const eventsSlice = createSlice({
  name: "events",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchActiveEvents.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchActiveEvents.fulfilled, (state, action) => {
        state.status = "succeeded";
        if (action.payload.unchanged) return;
        // استبدال كامل: الحدث اللي بيتقفل أو يتشال بيختفي من الجهاز.
        state.activeEvents = action.payload.events;
        state.datasetVersion = action.payload.version;
      })
      .addCase(fetchActiveEvents.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default eventsSlice.reducer;
