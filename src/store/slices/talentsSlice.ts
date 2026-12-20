import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { bundledTalents } from "../../assets/data";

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
  data: Talent[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

// --- 2. تحديد الحالة الأولية (Initial State) ---
const initialState: TalentsState = {
  data: bundledTalents as unknown as Talent[],
  status: "succeeded",
  error: null,
  lastSync: null,
};

// --- 3. إنشاء الـ Thunk الذكي لجلب البيانات ---
export const fetchTalents = createAsyncThunk(
  "talents/fetchTalents",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase.from("talents").select("*").eq("is_visible", true);

    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return { talents: data as Talent[], syncTime: new Date().toISOString() };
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

        const existingTalentsMap = new Map(state.data.map((talent) => [talent.id, talent]));
        action.payload.talents.forEach((newTalent) => {
          existingTalentsMap.set(newTalent.id, newTalent);
        });
        state.data = Array.from(existingTalentsMap.values());

        state.lastSync = action.payload.syncTime;
        state.error = null;
      })
      .addCase(fetchTalents.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      });
  },
});

export default talentsSlice.reducer;
