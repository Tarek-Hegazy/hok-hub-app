// src/store/slices/fontsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

// 1. تعريف شكل بيانات الخط
export interface ProfileFont {
  id: string;
  name: string;
  font_family: string; // اسم الخط الذي سيستخدمه التطبيق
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

// 2. تعريف شكل الحالة الخاصة بالخطوط
interface FontsState {
  allFonts: ProfileFont[];
  ownedFontIds: string[];
  status: "idle" | "loading" | "succeeded" | "failed";
  lastSync: string | null;
}

const initialState: FontsState = {
  allFonts: [],
  ownedFontIds: [],
  status: "idle",
  lastSync: null,
};

// 3. إنشاء دالة لجلب بيانات الخطوط
export const fetchAllFontData = createAsyncThunk(
  "fonts/fetchAll",
  async (userId?: string) => {
    // ✨ 1. جعل userId اختياريًا
    const { data: allFonts, error: allError } = await supabase
      .from("profile_name_fonts")
      .select("*");
    if (allError) throw allError;

    let ownedIds: string[] = [];
    // ✨ 2. جلب البيانات المملوكة فقط إذا كان هناك userId
    if (userId) {
      const { data: ownedFonts, error: ownedError } = await supabase
        .from("user_owned_fonts")
        .select("font_id")
        .eq("user_id", userId);
      if (ownedError) throw ownedError;
      ownedIds = ownedFonts.map((item) => item.font_id);
    }

    return { allFonts, ownedIds, syncTime: new Date().toISOString() };
  }
);

const fontsSlice = createSlice({
  name: "fonts", // 4. اسم الـ Slice
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllFontData.pending, (state) => {
        if (state.allFonts.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchAllFontData.fulfilled, (state, action) => {
        state.status = "succeeded";
        // 5. تحديث الحالات بالأسماء الجديدة
        state.allFonts = action.payload.allFonts;
        state.ownedFontIds = action.payload.ownedIds;
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchAllFontData.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default fontsSlice.reducer;
