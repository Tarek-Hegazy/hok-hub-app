// src/store/slices/onboardingSlice.ts

import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Hero } from "./heroesSlice";

interface OnboardingState {
  username: string;
  avatarUrl: string;
  age: string;
  gender: "male" | "female" | null;
  selectedHero: Hero | null;
  selectedRoles: string[];
}

const initialState: OnboardingState = {
  username: "",
  avatarUrl: "https://i.postimg.cc/SNqPMc4h/Moba-Hub-Logo.png", // Default avatar
  age: "",
  gender: null,
  selectedHero: null,
  selectedRoles: [],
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
    setSelectedHero: (state, action: PayloadAction<Hero | null>) => {
      state.selectedHero = action.payload;
    },
    setSelectedRoles: (state, action: PayloadAction<string[]>) => {
      state.selectedRoles = action.payload;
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
  setSelectedHero,
  setSelectedRoles,
  setAvatarUrl, // <-- أضفه هنا
  resetOnboardingState,
} = onboardingSlice.actions;

export default onboardingSlice.reducer;
