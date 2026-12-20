import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient"; // تأكد من أن المسار صحيح
import { EmblemAttribute } from "../../data/dummyData";
import { bundledEmblems } from "../../assets/data";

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
  data: Emblem[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null; // لتخزين تاريخ آخر مزامنة
}

// --- 2. تحديد الحالة الأولية (Initial State) ---
const initialState: EmblemsState = {
  data: bundledEmblems as unknown as Emblem[],
  status: "succeeded",
  error: null,
  lastSync: null,
};

// --- 3. إنشاء الـ Thunk الذكي لجلب البيانات ---
export const fetchEmblems = createAsyncThunk(
  "emblems/fetchEmblems",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase.from("emblems").select("*").eq("is_visible", true);

    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return { emblems: data as Emblem[], syncTime: new Date().toISOString() };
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

        const existingEmblemsMap = new Map(state.data.map((emblem) => [emblem.id, emblem]));
        action.payload.emblems.forEach((newEmblem) => {
          existingEmblemsMap.set(newEmblem.id, newEmblem);
        });
        state.data = Array.from(existingEmblemsMap.values());

        state.lastSync = action.payload.syncTime;
        state.error = null;
      })
      .addCase(fetchEmblems.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      });
  },
});

export default emblemsSlice.reducer;
