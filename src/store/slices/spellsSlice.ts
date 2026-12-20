import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient"; // تأكد من أن المسار صحيح
import { bundledSpells } from "../../assets/data";

// --- 1. تعريف شكل البيانات (Interfaces) ---
type LocalizedText = { [languageCode: string]: string };

export interface Spell {
  id: string;
  updated_at: string; // العمود الجديد والمهم للتحديثات
  created_at: string;
  name: LocalizedText | null;
  image_url: string | null;
  cooldown: string | null;
  summary: LocalizedText | null;
  description: LocalizedText | null;
  use_cases?: string[] | null;
  avoid_cases?: string[] | null;
  recommended_roles?: string[] | null;
  is_visible?: boolean;
}

interface SpellsState {
  data: Spell[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null; // لتخزين تاريخ آخر مزامنة
}

// --- 2. تحديد الحالة الأولية (Initial State) ---
const initialState: SpellsState = {
  data: bundledSpells as unknown as Spell[],
  status: "succeeded",
  error: null,
  lastSync: null,
};

// --- 3. إنشاء الـ Thunk الذكي لجلب البيانات ---
export const fetchSpells = createAsyncThunk(
  "spells/fetchSpells",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase.from("spells").select("*").eq("is_visible", true);
    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return { spells: data as Spell[], syncTime: new Date().toISOString() };
  },
);

// --- 4. إنشاء الـ Slice مع منطق الدمج (Merge Logic) ---
const spellsSlice = createSlice({
  name: "spells",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSpells.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchSpells.fulfilled, (state, action) => {
        state.status = "succeeded";

        const existingSpellsMap = new Map(state.data.map((spell) => [spell.id, spell]));
        action.payload.spells.forEach((newSpell) => {
          existingSpellsMap.set(newSpell.id, newSpell);
        });
        state.data = Array.from(existingSpellsMap.values());

        state.lastSync = action.payload.syncTime;
        state.error = null;
      })
      .addCase(fetchSpells.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      });
  },
});

export default spellsSlice.reducer;
