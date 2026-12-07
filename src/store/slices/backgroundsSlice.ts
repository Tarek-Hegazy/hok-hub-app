// src/store/slices/backgroundsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

export interface ProfileBackground {
  id: string;
  name: string;
  image_url: string;
  cost: number;
  is_pro: boolean;
  is_active: boolean;
  is_free: boolean;
  is_giftable: boolean;
  gift_limit: number | null; // ✨
  gift_count: number; // ✨
  updated_at: string | null;
  available_until: string | null; // ✨ أضف هذا السطر فقط ✨
}

interface BackgroundsState {
  allBackgrounds: ProfileBackground[]; // ستحتوي على كل الخلفيات (نشطة وغير نشطة)
  ownedBackgroundIds: string[];
  status: "idle" | "loading" | "succeeded" | "failed";
  lastSync: string | null; // تأكد من وجود هذا السطر
}

const initialState: BackgroundsState = {
  allBackgrounds: [],
  ownedBackgroundIds: [],
  status: "idle",
  lastSync: null,
};

export const fetchAllBackgroundData = createAsyncThunk(
  "backgrounds/fetchAll",
  async (userId: string) => {
    // 1. جلب كل الخلفيات (النشطة وغير النشطة)
    // هذا يضمن أن المستخدم سيرى دائمًا الخلفيات التي يمتلكها حتى لو تم إخفاؤها من المتجر
    const { data: allBackgrounds, error: allError } = await supabase
      .from("profile_backgrounds")
      .select("*");
    if (allError) throw allError;

    // 2. جلب IDs الخلفيات التي يمتلكها المستخدم (كما كان)
    const { data: ownedBackgrounds, error: ownedError } = await supabase
      .from("user_owned_backgrounds")
      .select("background_id")
      .eq("user_id", userId);
    if (ownedError) throw ownedError;

    const ownedIds = ownedBackgrounds.map((item) => item.background_id);

    return { allBackgrounds, ownedIds, syncTime: new Date().toISOString() };
  }
);

const backgroundsSlice = createSlice({
  name: "backgrounds",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllBackgroundData.pending, (state) => {
        if (state.allBackgrounds.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchAllBackgroundData.fulfilled, (state, action) => {
        state.status = "succeeded";
        // ببساطة نقوم باستبدال القائمة القديمة بالقائمة الجديدة المحدثة
        state.allBackgrounds = action.payload.allBackgrounds;
        state.ownedBackgroundIds = action.payload.ownedIds;
        state.lastSync = action.payload.syncTime; // ٣. ✨ تحديث lastSync هنا
      })
      .addCase(fetchAllBackgroundData.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export default backgroundsSlice.reducer;
