import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { loadDeltaDataset } from "../../lib/datasetVersion";
import { fetchActiveSeason, isSeasonExpired, type SeasonalFields } from "../../lib/seasonal";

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
export interface Equipment extends SeasonalFields {
  id: string;
  updated_at: string;
  created_at: string;

  name: LocalizedText | null;

  cost: number | null;

  attributes: EquipmentAttribute[] | null;

  passives: EquipmentPassive[] | null;

  story: LocalizedText | null;

  /** الوصف القصير اللي بيتعرض في قسم «الوصف» — نص واحد، وبيفضل null لبعض المعدات. */
  short_description?: string | null;

  tips: string | null;

  image_url: string | null;
  /** اللينك الأصلي (قبل نسخة WebP) — بديل لو النسخة الداخلية مش موجودة. */
  image_url_fallback?: string | null;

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
  /** بصمة إصدار الداتاسة على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
  data: Equipment[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

const initialState: EquipmentState = {
  // مفيش سنابشوت مدمج: السيرفر هو المصدر، والكاش على الجهاز بيغطي أوفلاين.
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
  datasetVersion: null,
};

export const fetchEquipment = createAsyncThunk(
  "equipment/fetchEquipment",
  // الإصدار: بنسأل عن بصمة الداتاسة الأول، وبننزّل بس لو اتغيّرت.
  async (_lastSyncTimestamp: string | null, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; data: unknown[] }>
    )["equipment"];
    const load = await loadDeltaDataset<Equipment>({
      table: "equipment",
      select: "*",
      visibleOnly: true,
      knownRows: (current?.data as Equipment[] | undefined) ?? [],
      knownVersion: current?.datasetVersion ?? null,
      idOf: (item) => String(item.id),
      updatedAtOf: (item) => item.updated_at ?? null,
    });
    // المعدة الموسمية بتختفي لوحدها: تاريخ الموسم عدّى، أو الموسم النشط بقى
    // موسم تاني. الفلترة هنا عشان كل الشاشات تشوف نفس الحقيقة.
    const activeSeason = await fetchActiveSeason();
    const rows = load.unchanged
      ? load.rows
      : load.rows.filter((row) => !isSeasonExpired(row, activeSeason));
    return {
      rows,
      version: load.version,
      unchanged: load.unchanged,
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
        state.error = null;
        // نفس البصمة: اللي على الجهاز هو الأحدث، مفيش تنزيل ومفيش تغيير.
        if (action.payload.unchanged) return;
        // استبدال كامل: الصفوف اللي اتشالت من السيرفر بتختفي من الجهاز.
        state.data = action.payload.rows;
        state.datasetVersion = action.payload.version;
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchEquipment.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "Error";
      });
  },
});

export default equipmentSlice.reducer;
