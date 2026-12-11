import { configureStore, combineReducers } from "@reduxjs/toolkit";
import hokFeedReducer from "./slices/hokFeedSlice";
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from "redux-persist";
import AsyncStorage from "@react-native-async-storage/async-storage";

// --- 1. استيراد كل الـ Reducers من ملفات الـ Slices ---
import heroesReducer from "./slices/heroesSlice";
import emblemsReducer from "./slices/emblemsSlice";
import equipmentReducer from "./slices/equipmentSlice";
import recipeComponentsReducer from "./slices/recipeComponentsSlice";
import spellsReducer from "./slices/spellsSlice";
import talentsReducer from "./slices/talentsSlice";
import favoritesReducer from "./slices/favoritesSlice";
import sectionsReducer from "./slices/sectionsSlice"; // <-- 1. استيراد
import authReducer from "./slices/authSlice"; // <-- 1. استيراد
import profileReducer from "./slices/profileSlice"; // <-- 1. استيراد
import onboardingReducer from "./slices/onboardingSlice";
import backgroundsReducer from "./slices/backgroundsSlice";
import colorsReducer from "./slices/colorsSlice";
import fontsReducer from "./slices/fontsSlice";
import bordersReducer from "./slices/bordersSlice";
import videoViewsReducer from "./slices/videoViewsSlice"; // استيراد
import sectionViewsReducer from "./slices/sectionViewsSlice";
import eventsReducer from "./slices/eventsSlice"; // ✨ استيراد
import paymentOptionsReducer from "./slices/paymentOptionsSlice";
import chargeOffersReducer from "./slices/chargeOffersSlice";
import carouselReducer from "./slices/carouselSlice"; // ✨ استيراد
import ranksReducer from "./slices/ranksSlice";

// --- 2. إعدادات الحفظ الدائم (Redux Persist) ---
const persistConfig = {
  key: "root", // المفتاح الرئيسي في ذاكرة التخزين
  storage: AsyncStorage, // تحديد نوع التخزين (ذاكرة الموبايل)
  version: 1, // رقم الإصدار، مفيد لو غيرت شكل الداتا في المستقبل

  // whitelist: نحدد هنا كل الـ slices اللي عايزين نحفظها
  whitelist: [
    // Keep the hero cache available offline after the first successful sync.
    "heroes",
    "emblems",
    "equipment",
    "recipeComponents",
    "spells",
    "talents",
    "favorites",
    "sections",
    "profile",
    "backgrounds",
    "colors",
    "fonts",
    "borders",
    "videoViews", // ✨ أضف هذا السطر فقط ✨
    "sectionViews",
    "events",
    "paymentOptions",
    "chargeOffers",
    "carousel",
    "hokFeed",
  ],
};

// --- 3. تجميع كل الـ Reducers في Reducer واحد رئيسي ---
const rootReducer = combineReducers({
  heroes: heroesReducer,
  emblems: emblemsReducer,
  equipment: equipmentReducer,
  recipeComponents: recipeComponentsReducer,
  spells: spellsReducer,
  talents: talentsReducer,
  favorites: favoritesReducer,
  sections: sectionsReducer, // <-- 3. إضافة
  auth: authReducer, // <-- 3. إضافة
  profile: profileReducer, // <-- 3. إضافة
  onboarding: onboardingReducer,
  backgrounds: backgroundsReducer, // ٢. إضافة الـ Reducer الجديد هنا
  colors: colorsReducer, // ٢. إضافة الـ Reducer الجديد هنا
  fonts: fontsReducer, // ٢. إضافة الـ Reducer الجديد هنا
  borders: bordersReducer, // ٢. إضافة الـ Reducer الجديد هنا
  videoViews: videoViewsReducer, // ✅ إضافة
  sectionViews: sectionViewsReducer, // ✅ إضافة
  events: eventsReducer, // ✨ إضافة
  paymentOptions: paymentOptionsReducer,
  chargeOffers: chargeOffersReducer,
  carousel: carouselReducer,
  ranks: ranksReducer,
  hokFeed: hokFeedReducer,
});

// --- 4. إنشاء الـ Reducer المحفوظ (Persisted Reducer) ---
const persistedReducer = persistReducer(persistConfig, rootReducer);

// --- 5. إنشاء وتصدير الـ Store ---
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

// --- 6. إنشاء وتصدير الـ Persistor ---
export const persistor = persistStore(store);

// --- 7. تصدير أنواع البيانات (Types) لسهولة الاستخدام مع TypeScript ---
// export type RootState = ReturnType<typeof store.getState>;
export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
