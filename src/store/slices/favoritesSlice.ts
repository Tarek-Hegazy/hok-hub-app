import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface FavoritesState {
  heroIds: string[];
}

const initialState: FavoritesState = {
  heroIds: [],
};

const favoritesSlice = createSlice({
  name: "favorites",
  initialState,
  reducers: {
    // Action لإضافة بطل للمفضلة
    addFavorite: (state, action: PayloadAction<string>) => {
      // نتأكد إنه مش موجود قبل ما نضيفه
      if (!state.heroIds.includes(action.payload)) {
        state.heroIds.push(action.payload);
      }
    },
    // Action لإزالة بطل من المفضلة
    removeFavorite: (state, action: PayloadAction<string>) => {
      state.heroIds = state.heroIds.filter((id) => id !== action.payload);
    },
  },
});

export const { addFavorite, removeFavorite } = favoritesSlice.actions;
export default favoritesSlice.reducer;
