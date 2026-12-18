import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

export interface CarouselItem {
  id: string;
  created_at: string;
  updated_at: string;

  title: string;
  subtitle: string | null;

  image_url: string;

  action_type: "none" | "navigate" | "url";
  action_value: string | null;

  badge_text: string | null;
  button_text: string | null;

  /** سطور قصيرة تحت العنوان، بتيجي من محرر الأدمن. */
  bullets: string[] | null;

  /** مكان الزرار على الصورة: ركنه الأعلى الشمال، نسبة من الكارت. */
  button_x: number | null;
  button_y: number | null;

  /** 1 لما الشريحة تتألف من المحرر الجديد. أقل من كده = صف قديم. */
  design_version: number | null;

  priority: number;

  start_date: string | null;
  end_date: string | null;

  is_active: boolean;
}

interface CarouselState {
  data: CarouselItem[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

const initialState: CarouselState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
};
export const fetchCarousel = createAsyncThunk(
  "carousel/fetchCarousel",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase
      .from("carousel_items")
      .select("*")
      .eq("is_active", true)
      .order("priority", { ascending: false });

    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return {
      carousel: data as CarouselItem[],
      syncTime: new Date().toISOString(),
    };
  },
);

const carouselSlice = createSlice({
  name: "carousel",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCarousel.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })

      .addCase(fetchCarousel.fulfilled, (state, action) => {
        state.status = "succeeded";

        const carouselMap = new Map(state.data.map((item) => [item.id, item]));

        action.payload.carousel.forEach((item) => {
          carouselMap.set(item.id, item);
        });

        state.data = Array.from(carouselMap.values());

        state.lastSync = action.payload.syncTime;
        state.error = null;
      })

      .addCase(fetchCarousel.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "Unknown Error";
      });
  },
});
export default carouselSlice.reducer;
