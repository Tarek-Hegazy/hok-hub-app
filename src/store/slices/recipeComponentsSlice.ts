import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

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
  async (lastSyncTimestamp: string | null) => {
    let query = supabase.from("recipe_components").select("*");

    if (lastSyncTimestamp) {
      query = query.gt("updated_at", lastSyncTimestamp);
    }

    // const { data, error } = await query;
    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return {
      recipeComponents: data as RecipeComponent[],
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

        const map = new Map(state.data.map((item) => [item.id, item]));

        action.payload.recipeComponents.forEach((item) => {
          map.set(item.id, item);
        });

        state.data = Array.from(map.values());

        state.lastSync = action.payload.syncTime;

        state.error = null;
      })

      .addCase(fetchRecipeComponents.rejected, (state, action) => {
        state.status = "failed";

        state.error =
          action.error.message || "Failed to fetch recipe components";
      });
  },
});

export default recipeComponentsSlice.reducer;
