import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { loadVersionedDataset } from "../../lib/datasetVersion";

// --- 1. تعريف شكل البيانات (Interfaces) ---
type LocalizedText = { [languageCode: string]: string };

// تم تعديل تعريف Talent ليتوافق مع شكل البيانات الحقيقي
export interface Talent {
  id: string;
  updated_at: string;

  emblem_id: string | null;

  name: LocalizedText | null;
  benefits: LocalizedText | null;
  description: LocalizedText | null;

  icon_url: string | null;

  arcana_color: string | null;
  arcana_type: string | null;

  is_visible: boolean;

  max_level: number;
  quantity: number;
}

interface TalentsState {
  /** بصمة إصدار الداتاسة على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
  data: Talent[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

// --- 2. تحديد الحالة الأولية (Initial State) ---
const initialState: TalentsState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
  datasetVersion: null,
};

// --- 3. إنشاء الـ Thunk الذكي لجلب البيانات ---
export const fetchTalents = createAsyncThunk(
  "talents/fetchTalents",
  // الإصدار: بنسأل عن بصمة الداتاسة الأول، وبننزّل بس لو اتغيّرت.
  async (_lastSyncTimestamp: string | null, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; data: unknown[] }>
    )["talents"];
    const load = await loadVersionedDataset<Talent>({
      table: "talents",
      select: "*",
      visibleOnly: true,
      knownVersion: current?.datasetVersion ?? null,
      knownRows: current?.data.length ?? 0,
    });
    return {
      rows: load.rows,
      version: load.version,
      unchanged: load.unchanged,
      syncTime: new Date().toISOString(),
    };
  },
);

// --- 4. إنشاء الـ Slice مع منطق الدمج (Merge Logic) ---
const talentsSlice = createSlice({
  name: "talents",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTalents.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchTalents.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;
        // نفس البصمة: اللي على الجهاز هو الأحدث، مفيش تنزيل ومفيش تغيير.
        if (action.payload.unchanged) return;
        // استبدال كامل: الصفوف اللي اتشالت من السيرفر بتختفي من الجهاز.
        state.data = action.payload.rows;
        state.datasetVersion = action.payload.version;
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchTalents.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      });
  },
});

export default talentsSlice.reducer;
