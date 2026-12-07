// src/store/slices/colorsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

// ١. تعريف شكل بيانات اللون
export interface ProfileColor {
  id: string;
  name: string;
  colors: string[]; // مصفوفة من الألوان (لون واحد أو أكثر للتدرج)
  cost: number;
  is_pro: boolean;
  is_active: boolean;
  is_free: boolean;
  is_giftable: boolean;
  gift_limit: number | null;
  gift_count: number;
  updated_at: string | null;
  available_until: string | null;
}

// ٢. تعريف شكل الحالة الخاصة بالألوان
interface ColorsState {
  allColors: ProfileColor[];
  ownedColorIds: string[];
  status: "idle" | "loading" | "succeeded" | "failed";
  lastSync: string | null;
}

const initialState: ColorsState = {
  allColors: [],
  ownedColorIds: [],
  status: "idle",
  lastSync: null,
};

// ٣. إنشاء دالة لجلب بيانات الألوان
export const fetchAllColorData = createAsyncThunk(
  "colors/fetchAll",
  async (userId?: string) => {
    // ✨ 1. جعل userId اختياريًا
    const { data: allColors, error: allError } = await supabase
      .from("profile_name_colors")
      .select("*");
    if (allError) throw allError;

    let ownedIds: string[] = [];
    // ✨ 2. جلب البيانات المملوكة فقط إذا كان هناك userId
    if (userId) {
      const { data: ownedColors, error: ownedError } = await supabase
        .from("user_owned_colors")
        .select("color_id")
        .eq("user_id", userId);
      if (ownedError) throw ownedError;
      ownedIds = ownedColors.map((item) => item.color_id);
    }

    return { allColors, ownedIds, syncTime: new Date().toISOString() };
  }
);

const colorsSlice = createSlice({
  name: "colors", // ٤. اسم الـ Slice
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllColorData.pending, (state) => {
        if (state.allColors.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchAllColorData.fulfilled, (state, action) => {
        state.status = "succeeded";
        // ٥. تحديث الحالات بالأسماء الجديدة
        state.allColors = action.payload.allColors;
        state.ownedColorIds = action.payload.ownedIds;
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchAllColorData.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default colorsSlice.reducer;
