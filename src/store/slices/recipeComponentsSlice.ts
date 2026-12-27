import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { refreshVersionedCache } from "../../lib/datasetVersion";
import { CACHE_KEYS } from "../../lib/offlineCache";

type LocalizedText = {
  [languageCode: string]: string;
};

export interface RecipeAttribute {
  name: LocalizedText | null;
  value: string;
}

export interface RecipeComponent {
  id: string;
  name: LocalizedText | null;
  image_url: string;
  short_description: LocalizedText | null;
  attributes: RecipeAttribute[] | null;
  category: string | null;
  is_basic: boolean | null;
  created_at: string;
  updated_at: string;
}

interface RecipeComponentsState {
  data: RecipeComponent[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
}

const initialState: RecipeComponentsState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
};

export const fetchRecipeComponents = createAsyncThunk(
  "recipeComponents/fetchRecipeComponents",
  async (_lastSyncTimestamp: string | null) => {
    // بالإصدار: قبل كده كان بيضرب استعلام دلتا بالوقت في كل فتحة. دلوقتي
    // بيتقرا من الكاش وبيتنزّل لما نسخة الجدول تتغيّر بس.
    const { rows } = await refreshVersionedCache<RecipeComponent>({
      key: CACHE_KEYS.recipeComponents,
      table: "recipe_components",
      fetchRows: async () => {
        const { data, error } = await supabase.from("recipe_components").select("*");
        if (error) throw new Error(error.message);
        return (data ?? []) as RecipeComponent[];
      },
    });

    return {
      recipeComponents: rows,
      syncTime: new Date().toISOString(),
    };
  },
);

const recipeComponentsSlice = createSlice({
  name: "recipeComponents",
  initialState,
  reducers: {},

  extraReducers: (builder) => {
    builder

      .addCase(fetchRecipeComponents.pending, (state) => {
        if (state.data.length === 0) {
          state.status = "loading";
        }
      })

      .addCase(fetchRecipeComponents.fulfilled, (state, action) => {
        state.status = "succeeded";

        // القايمة كاملة كل مرة (من الكاش أو من السيرفر)، فبنستبدل — الصف اللي
        // اتشال من السيرفر بيختفي بدل ما يفضل معروض.
        state.data = action.payload.recipeComponents;

        state.lastSync = action.payload.syncTime;

        state.error = null;
      })

      .addCase(fetchRecipeComponents.rejected, (state, action) => {
        state.status = "failed";

        state.error = action.error.message || "Failed to fetch recipe components";
      });
  },
});

export default recipeComponentsSlice.reducer;
