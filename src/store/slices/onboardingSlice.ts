// src/store/slices/onboardingSlice.ts

import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Hero } from "./heroesSlice";

export interface OnboardingState {
  username: string;
  avatarUrl: string;
  age: string;
  gender: "male" | "female" | null;
  country: string | null;
  selectedHero: Hero | null;
  selectedRoles: string[];
  highest_rank_id: string | null;
}

const initialState: OnboardingState = {
  username: "",
  avatarUrl: "",
  age: "",
  gender: null,
  country: null,
  selectedHero: null,
  selectedRoles: [],
  highest_rank_id: null,
};

const onboardingSlice = createSlice({
  name: "onboarding",
  initialState,
  reducers: {
    // Reducer لكل حقل نريد تحديثه
    setUsername: (state, action: PayloadAction<string>) => {
      state.username = action.payload;
    },
    setAge: (state, action: PayloadAction<string>) => {
      state.age = action.payload;
    },
    setGender: (state, action: PayloadAction<"male" | "female" | null>) => {
      state.gender = action.payload;
    },
    setCountry: (state, action: PayloadAction<string | null>) => {
      state.country = action.payload;
    },
    setSelectedHero: (state, action: PayloadAction<Hero | null>) => {
      state.selectedHero = action.payload;
    },
    setSelectedRoles: (state, action: PayloadAction<string[]>) => {
      state.selectedRoles = action.payload;
    },
    setHighestRankId: (state, action: PayloadAction<string | null>) => {
      state.highest_rank_id = action.payload;
    },
    setAvatarUrl: (state, action: PayloadAction<string>) => {
      state.avatarUrl = action.payload;
    },
    // Reducer لإعادة تعيين الحالة بعد انتهاء العملية
    resetOnboardingState: () => initialState,
  },
});

export const {
  setUsername,
  setAge,
  setGender,
  setCountry,
  setSelectedHero,
  setSelectedRoles,
  setHighestRankId,
  setAvatarUrl, // <-- أضفه هنا
  resetOnboardingState,
} = onboardingSlice.actions;

export default onboardingSlice.reducer;
