// src/store/slices/eventsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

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
}

const initialState: EventsState = {
  activeEvents: [],
  status: "idle",
};

// 3. دالة لجلب الأحداث النشطة فقط
export const fetchActiveEvents = createAsyncThunk(
  "events/fetchActive",
  async () => {
    const { data, error } = await supabase
      .from("app_promotions")
      .select("*")
      .eq("is_active", true); // جلب الأحداث المفعلة فقط

    if (error) throw error;
    return data as AppEvent[];
  }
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
        state.activeEvents = action.payload;
      })
      .addCase(fetchActiveEvents.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default eventsSlice.reducer;
