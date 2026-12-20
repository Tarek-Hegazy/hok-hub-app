import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { bundledEquipment } from "../../assets/data";

type LocalizedText = { [languageCode: string]: string };

interface EquipmentRecipeItem {
  item_id: string;
  quantity: number;
}

interface EquipmentAttribute {
  name: LocalizedText | null;
  value: string | number;
}

interface EquipmentPassive {
  name: LocalizedText | null;
  description: LocalizedText | null;
}

// 🛠️ أنواع البيانات الجديدة للمحتوى داخل CounteredBy

interface CounteredByHero {
  name: string; // يستخدم كـ ID في العرض
  description: string;
}

type CounteredByItem = string;

type CounteredByEffect = string;

// 🛠️ تحديث الـ interface الرئيسي لـ CounteredBy
interface CounteredBy {
  items?: CounteredByItem[]; // تم تحديث النوع
  heroes?: CounteredByHero[]; // إضافة حقل الأبطال
  effects?: CounteredByEffect[]; // إضافة حقل التأثيرات
  description?: LocalizedText; // إضافة حقل الوصف العام (عربي/إنجليزي)
}

// --- 👇 التصحيح الجوهري هنا 👇 ---
export interface Equipment {
  id: string;
  updated_at: string;
  created_at: string;

  name: LocalizedText | null;

  cost: number | null;

  attributes: EquipmentAttribute[] | null;

  passives: EquipmentPassive[] | null;

  story: LocalizedText | null;

  tips: string | null;

  image_url: string | null;

  category: { ar: string; en: string }[] | null;

  suitable_for_heroes: { [role: string]: string[] } | null;

  good_against_heroes: { [role: string]: string[] } | null;

  countered_by: CounteredBy | null;

  is_visible: boolean | null;

  // 👇 دول هنا
  recipe?: EquipmentRecipeItem[] | null;

  tags?: string[] | null;

  counter_notes?: {
    ar?: string;
    en?: string;
  } | null;

  active_skill?: {
    name?: {
      ar?: string;
      en?: string;
    };

    description?: {
      ar?: string;
      en?: string;
    };

    cooldown?: number;

    icon_url?: string;
  };
}
// --- 👆 نهاية التصحيح 👆 ---

interface EquipmentState {
  data: Equipment[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

const initialState: EquipmentState = {
  data: bundledEquipment as unknown as Equipment[],
  // الداتا المدمجة جاهزة، فمفيش حالة «لسه بيحمّل» في أول فتحة.
  status: "succeeded",
  error: null,
  lastSync: null,
};

export const fetchEquipment = createAsyncThunk(
  "equipment/fetchEquipment",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase.from("equipment").select("*").eq("is_visible", true);
    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return {
      equipment: data as Equipment[],
      syncTime: new Date().toISOString(),
    };
  },
);

const equipmentSlice = createSlice({
  name: "equipment",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchEquipment.pending, (state) => {
        if (state.data.length === 0) state.status = "loading";
      })
      .addCase(fetchEquipment.fulfilled, (state, action) => {
        state.status = "succeeded";
        const map = new Map(state.data.map((item) => [item.id, item]));
        action.payload.equipment.forEach((item) => map.set(item.id, item));
        state.data = Array.from(map.values());
        state.lastSync = action.payload.syncTime;
        state.error = null;
      })
      .addCase(fetchEquipment.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "Error";
      });
  },
});

export default equipmentSlice.reducer;
