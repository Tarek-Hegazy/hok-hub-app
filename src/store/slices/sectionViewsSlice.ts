// src/store/slices/sectionViewsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

interface SectionViewsState {
  views: Record<string, number>;
  status: "idle" | "loading" | "succeeded" | "failed";
}

const initialState: SectionViewsState = {
  views: {},
  status: "idle",
};

export const fetchSectionViews = createAsyncThunk(
  "sectionViews/fetchAll",
  async () => {
    const { data, error } = await supabase.from("section_views").select("*");
    if (error) throw error;

    const viewsRecord: Record<string, number> = {};
    for (const item of data) {
      viewsRecord[item.section_key] = item.view_count;
    }
    return viewsRecord;
  }
);

const sectionViewsSlice = createSlice({
  name: "sectionViews",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSectionViews.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchSectionViews.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.views = action.payload;
      })
      .addCase(fetchSectionViews.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default sectionViewsSlice.reducer;
