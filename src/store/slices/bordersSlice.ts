// src/store/slices/bordersSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

// 1. تعريف شكل بيانات الإطار
export interface ProfileBorder {
  id: string;
  name: string;
  image_url: string; // رابط صورة الإطار (يفضل PNG شفاف)
  mask_url: string | null;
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

// 2. تعريف شكل الحالة الخاصة بالإطارات
interface BordersState {
  allBorders: ProfileBorder[];
  ownedBorderIds: string[];
  status: "idle" | "loading" | "succeeded" | "failed";
  lastSync: string | null;
}

const initialState: BordersState = {
  allBorders: [],
  ownedBorderIds: [],
  status: "idle",
  lastSync: null,
};

// 3. إنشاء دالة لجلب بيانات الإطارات
export const fetchAllBorderData = createAsyncThunk(
  "borders/fetchAll",
  async (userId?: string) => {
    // ✨ 1. جعل userId اختياريًا
    const { data: allBorders, error: allError } = await supabase
      .from("profile_avatar_borders")
      .select("*");
    if (allError) throw allError;

    let ownedIds: string[] = [];
    // ✨ 2. جلب البيانات المملوكة فقط إذا كان هناك userId
    if (userId) {
      const { data: ownedBorders, error: ownedError } = await supabase
        .from("user_owned_borders")
        .select("border_id")
        .eq("user_id", userId);
      if (ownedError) throw ownedError;
      ownedIds = ownedBorders.map((item) => item.border_id);
    }

    return { allBorders, ownedIds, syncTime: new Date().toISOString() };
  }
);

const bordersSlice = createSlice({
  name: "borders", // 4. اسم الـ Slice
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllBorderData.pending, (state) => {
        if (state.allBorders.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchAllBorderData.fulfilled, (state, action) => {
        state.status = "succeeded";
        // 5. تحديث الحالات بالأسماء الجديدة
        state.allBorders = action.payload.allBorders;
        state.ownedBorderIds = action.payload.ownedIds;
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchAllBorderData.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default bordersSlice.reducer;
