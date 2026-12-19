import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

type LocalizedText = { [languageCode: string]: string };

export interface Section {
  id: string;
  title: LocalizedText;
  image_url: string | null;
  navigateto: string;
  order: number;
  updated_at: string; // تم إضافة العمود
  key: string; // ✨ هذا هو السطر الوحيد الذي تمت إضافته ✨
}

interface SectionsState {
  data: Section[];
  status: "idle" | "loading" | "succeeded" | "failed";
  lastSync: string | null; // تم إضافة تاريخ المزامنة
}

const initialState: SectionsState = {
  data: [],
  status: "idle",
  lastSync: null,
};

export const fetchSections = createAsyncThunk(
  "sections/fetchSections",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase.from("sections").select("*").order("order");
    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return { sections: data as Section[], syncTime: new Date().toISOString() };
  },
);

const sectionsSlice = createSlice({
  name: "sections",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSections.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchSections.fulfilled, (state, action) => {
        state.status = "succeeded";
        const map = new Map(state.data.map((item) => [item.id, item]));
        action.payload.sections.forEach((item) => map.set(item.id, item));
        state.data = Array.from(map.values()).sort((a, b) => a.order - b.order); // إعادة الترتيب
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchSections.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default sectionsSlice.reducer;
