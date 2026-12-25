import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { loadVersionedDataset } from "../../lib/datasetVersion";

// --- 1. تعريف شكل البيانات (Interfaces) ---
type LocalizedText = { [languageCode: string]: string };

export interface Spell {
  id: string;
  updated_at: string; // العمود الجديد والمهم للتحديثات
  created_at: string;
  name: LocalizedText | null;
  image_url: string | null;
  cooldown: string | null;
  summary: LocalizedText | null;
  description: LocalizedText | null;
  /** تصنيف التعويذة: attack / defense / control / support — بيتظبط من لوحة الإدارة. */
  category?: string | null;
  use_cases?: string[] | null;
  avoid_cases?: string[] | null;
  recommended_roles?: string[] | null;
  is_visible?: boolean;
}

interface SpellsState {
  /** بصمة إصدار الداتاسة على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
  data: Spell[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null; // لتخزين تاريخ آخر مزامنة
}

// --- 2. تحديد الحالة الأولية (Initial State) ---
const initialState: SpellsState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
  datasetVersion: null,
};

// --- 3. إنشاء الـ Thunk الذكي لجلب البيانات ---
export const fetchSpells = createAsyncThunk(
  "spells/fetchSpells",
  // الإصدار: بنسأل عن بصمة الداتاسة الأول، وبننزّل بس لو اتغيّرت.
  async (_lastSyncTimestamp: string | null, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; data: unknown[] }>
    )["spells"];
    const load = await loadVersionedDataset<Spell>({
      table: "spells",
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
const spellsSlice = createSlice({
  name: "spells",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSpells.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchSpells.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;
        // نفس البصمة: اللي على الجهاز هو الأحدث، مفيش تنزيل ومفيش تغيير.
        if (action.payload.unchanged) return;
        // استبدال كامل: الصفوف اللي اتشالت من السيرفر بتختفي من الجهاز.
        state.data = action.payload.rows;
        state.datasetVersion = action.payload.version;
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchSpells.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      });
  },
});

export default spellsSlice.reducer;
