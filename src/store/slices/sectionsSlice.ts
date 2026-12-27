import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { refreshVersionedCache } from "../../lib/datasetVersion";
import { CACHE_KEYS } from "../../lib/offlineCache";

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
  async (_lastSyncTimestamp: string | null) => {
    // بالإصدار: الجدول صغير (٤ صفوف) وكان بيتقرا كامل في كل فتحة. دلوقتي بيتقرا
    // مرة وبيتخزن مع نسخته، وأي تعديل من اللوحة بيحرّك النسخة فالقراءة بتحصل.
    const { rows } = await refreshVersionedCache<Section>({
      key: CACHE_KEYS.sections,
      table: "sections",
      fetchRows: async () => {
        const { data, error } = await supabase.from("sections").select("*").order("order");
        if (error) throw new Error(error.message);
        return (data ?? []) as Section[];
      },
    });
    return { sections: rows, syncTime: new Date().toISOString() };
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
