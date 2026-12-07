// src/store/slices/videoViewsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

// تعريف شكل البيانات: كائن يربط كل videoId بعدد مشاهداته
interface VideoViewsState {
  views: Record<string, number>;
  status: "idle" | "loading" | "succeeded" | "failed";
}

const initialState: VideoViewsState = {
  views: {},
  status: "idle",
};

// Thunk لجلب كل عدادات المشاهدات مرة واحدة
export const fetchVideoViews = createAsyncThunk(
  "videoViews/fetchAll",
  async () => {
    const { data, error } = await supabase.rpc("get_all_video_views");
    if (error) throw error;

    // تحويل القائمة إلى كائن لسهولة الوصول
    const viewsRecord: Record<string, number> = {};
    for (const item of data) {
      viewsRecord[item.video_id] = item.view_count;
    }
    return viewsRecord;
  }
);

const videoViewsSlice = createSlice({
  name: "videoViews",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchVideoViews.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchVideoViews.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.views = action.payload;
      })
      .addCase(fetchVideoViews.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default videoViewsSlice.reducer;
