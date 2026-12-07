import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

// --- 1. تعريف شكل البيانات (Interfaces) ---

type LocalizedText = { [languageCode: string]: string };

export interface PlaystyleGuide {
  earlyGame: LocalizedText;
  midGame: LocalizedText;
  lateGame: LocalizedText;
}

// تم تعديل شكل HeroSkill ليكون مطابقًا للبيانات الحقيقية
export interface HeroSkill {
  id: string;
  name: LocalizedText | null;
  description: LocalizedText | null;
  image_url: string | null;
  tags: string[] | null;
  cooldown?: string | null; // أصبح اختياريًا
}
export interface BuildArcana {
  arcanaId: string;
  count: number;
}

export interface HeroBuild {
  name: LocalizedText | null;

  source?: LocalizedText | null;

  itemIds: string[];

  spellId?: string | null;

  arcanas?: BuildArcana[];

  description?: LocalizedText | null;
}

export interface GuideVideo {
  title: LocalizedText | null;
  youtubeId: string | null; // تم تصحيح الاسم هنا لـ youtubeId
  channelName: string | null; // تم إضافة channelName
}

export interface ComboStep {
  type: "skill" | "basic_attack";
  skillId?: string;
}

// تعريف شكل الكومبو الواحد
export interface HeroCombo {
  name: LocalizedText | null;
  steps: ComboStep[];
}

// التعريف الرئيسي والنهائي لشكل البطل
export interface Hero {
  id: string;
  created_at: string;
  updated_at: string;
  name: LocalizedText | null;
  role: { ar: string; en: string }[] | null;
  lane: { ar: string; en: string }[] | null;
  image_url: string | null;
  full_image_url: string | null;
  description: LocalizedText | null;
  playstyleGuide: LocalizedText | null;
  skills: HeroSkill[] | null;
  combo: HeroCombo[] | null;
  builds: HeroBuild[] | null;
  goodAgainstHeroIds: string[] | null;
  weakAgainstHeroIds: string[] | null;
  guideVideos: GuideVideo[] | null;
  heartsCount: number | null;
  difficulty?: number;

  hero_title?: {
    ar: string;
    en: string;
  };

  hero_story?: {
    ar: string;
    en: string;
  };

  skins?: any[];

  hero_tags?: string[];

  strengths?: string[];

  weaknesses?: string[];

  partnerHeroIds?: string[];

  recommended_arcana?: {
    red?: string[];
    blue?: string[];
    green?: string[];
  };

  playstyle_tips?: {
    ar: string;
    en: string;
  };

  pick_when?: string[];

  avoid_when?: string[];

  power_spikes?: string[];

  common_mistakes?: string[];
  tier?: string;
}

interface HeroesState {
  data: Hero[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

// --- 2. تحديد الحالة الأولية (Initial State) ---
const initialState: HeroesState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
};

// --- 3. إنشاء الـ Thunk الذكي لجلب البيانات ---
export const fetchHeroes = createAsyncThunk(
  "heroes/fetchHeroes",
  async (lastSyncTimestamp: string | null) => {
    let query = supabase.from("heroes").select("*");
    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return { heroes: data as Hero[], syncTime: new Date().toISOString() };
  },
);

// --- 4. إنشاء الـ Slice مع منطق الدمج ---
const heroesSlice = createSlice({
  name: "heroes",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchHeroes.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })
      .addCase(fetchHeroes.fulfilled, (state, action) => {
        state.status = "succeeded";
        const existingHeroesMap = new Map(
          state.data.map((hero) => [hero.id, hero]),
        );
        action.payload.heroes.forEach((newHero) => {
          existingHeroesMap.set(newHero.id, newHero);
        });
        state.data = Array.from(existingHeroesMap.values());
        state.lastSync = action.payload.syncTime;
        state.error = null;
      })
      .addCase(fetchHeroes.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      });
  },
});

export default heroesSlice.reducer;
