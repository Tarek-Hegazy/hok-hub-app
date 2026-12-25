import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { loadVersionedDataset } from "../../lib/datasetVersion";
import { EmblemAttribute } from "../../data/dummyData";

// --- 1. تعريف شكل البيانات (Interfaces) ---
type LocalizedText = {
  ar: string;
  en: string;
};

type RecommendedArcana = {
  red: string[];
  green: string[];
  blue: string[];
};

export interface Emblem {
  id: string;
  updated_at: string;

  name: LocalizedText | null;

  icon_url: string | null;
  role_icon: string | null;

  description: LocalizedText | null;
  summary: LocalizedText | null;

  red_description: LocalizedText | null;
  green_description: LocalizedText | null;
  blue_description: LocalizedText | null;

  recommended_arcana: RecommendedArcana | null;

  attributes: EmblemAttribute[] | null;

  is_visible: boolean | null;
}

interface EmblemsState {
  /** بصمة إصدار الداتاسة على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
  data: Emblem[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null; // لتخزين تاريخ آخر مزامنة
}

// --- 2. تحديد الحالة الأولية (Initial State) ---
const initialState: EmblemsState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
  datasetVersion: null,
};

// --- 3. إنشاء الـ Thunk الذكي لجلب البيانات ---
export const fetchEmblems = createAsyncThunk(
  "emblems/fetchEmblems",
  // الإصدار: بنسأل عن بصمة الداتاسة الأول، وبننزّل بس لو اتغيّرت.
  async (_lastSyncTimestamp: string | null, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; data: unknown[] }>
    )["emblems"];
    const load = await loadVersionedDataset<Emblem>({
      table: "emblems",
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
const emblemsSlice = createSlice({
  name: "emblems",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchEmblems.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchEmblems.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;
        // نفس البصمة: اللي على الجهاز هو الأحدث، مفيش تنزيل ومفيش تغيير.
        if (action.payload.unchanged) return;
        // استبدال كامل: الصفوف اللي اتشالت من السيرفر بتختفي من الجهاز.
        state.data = action.payload.rows;
        state.datasetVersion = action.payload.version;
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchEmblems.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      });
  },
});

export default emblemsSlice.reducer;
