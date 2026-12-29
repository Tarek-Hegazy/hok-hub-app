import { configureStore, combineReducers } from "@reduxjs/toolkit";
import hokFeedReducer from "./slices/hokFeedSlice";
import {
  persistStore,
  persistReducer,
  createTransform,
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
import profileReducer from "./slices/profileSlice";
import profilesReducer from "./slices/profilesSlice"; // <-- 1. استيراد
import onboardingReducer from "./slices/onboardingSlice";
import videoViewsReducer from "./slices/videoViewsSlice"; // استيراد
import sectionViewsReducer from "./slices/sectionViewsSlice";
import eventsReducer from "./slices/eventsSlice"; // ✨ استيراد
import carouselReducer from "./slices/carouselSlice"; // ✨ استيراد
import ranksReducer from "./slices/ranksSlice";
import { hydrateHeroDetails } from "./slices/heroesSlice";
import {
  HERO_DETAIL_PREFIX,
  getItem,
  getKeys,
  heroDetailKey,
  removeItem,
  setItem,
} from "../lib/offlineStore";

// --- 2. إعدادات الحفظ الدائم (Redux Persist) ---
// تفاصيل الأبطال لوحدها بتعدّي ٤ ميجا، وسقف localStorage في المتصفح ٥ ميجا.
// لو حفظناها في redux-persist، التخزين بيتملي والكتابة بتفشل في صمت (ده كان
// سبب وقوف الـprefetch عند ١١٠ بطل). فبنتجاهلها هنا، وبتتحفظ في
// IndexedDB (الويب) / ملفات (الموبايل) عن طريق offlineStore.
const heroesTransform = createTransform<Record<string, unknown>, Record<string, unknown>>(
  (inbound, key) => (key === "heroes" ? { ...inbound, details: {}, detailStatus: {} } : inbound),
  (outbound) => outbound,
  { whitelist: ["heroes"] },
);

const persistConfig = {
  key: "root", // المفتاح الرئيسي في ذاكرة التخزين
  storage: AsyncStorage, // تحديد نوع التخزين (ذاكرة الموبايل)
  transforms: [heroesTransform],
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
    // البروفايلات العامة: بتفتح أوفلاين بأسماء وصور صح، ومسقوفة بـ300 صف.
    "profiles",
    "backgrounds",
    "videoViews", // ✨ أضف هذا السطر فقط ✨
    "sectionViews",
    "events",
    "carousel",
    "hokFeed",
    // الرانكات: شاشة ترتيب الأبطال بتقراها، فبتتخزن عشان تشتغل أوفلاين.
    "ranks",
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
  profiles: profilesReducer,
  onboarding: onboardingReducer,
  videoViews: videoViewsReducer, // ✅ إضافة
  sectionViews: sectionViewsReducer, // ✅ إضافة
  events: eventsReducer, // ✨ إضافة
  carousel: carouselReducer,
  ranks: ranksReducer,
  hokFeed: hokFeedReducer,
});

// --- 4. إنشاء الـ Reducer المحفوظ (Persisted Reducer) ---
const persistedReducer = persistReducer<ReturnType<typeof rootReducer>>(persistConfig, rootReducer);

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

// --- 5.b كاش تفاصيل الأبطال خارج redux-persist ---
// كل بطل بيتكتب في مفتاح لوحده، فأي دفعة جديدة بتضيف من غير ما نعيد كتابة الكل.
// `?? {}` مقصودة: الحالة المحفوظة ممكن ترجع من غير الحقل ده (كاش قديم)،
// وObject.entries(undefined) بترمي وتقتل التطبيق عند أول تغيير في الستور.
let lastDetails = (store.getState() as unknown as RootState).heroes.details ?? {};
store.subscribe(() => {
  const next = (store.getState() as unknown as RootState).heroes.details ?? {};
  if (next === lastDetails) return;
  const previous = lastDetails ?? {};
  lastDetails = next;
  for (const [id, hero] of Object.entries(next)) {
    if (previous[id] !== hero) void setItem(heroDetailKey(id), hero);
  }
  for (const id of Object.keys(previous)) {
    if (!next[id]) void removeItem(heroDetailKey(id));
  }
});

/** بترجّع تفاصيل الأبطال المتخزنة محليًا للستور. بتتنفذ مرة عند فتح التطبيق. */
export async function hydrateOfflineHeroDetails(): Promise<void> {
  try {
    const keys = await getKeys(HERO_DETAIL_PREFIX);
    if (keys.length === 0) return;
    const stored = await Promise.all(keys.map((key) => getItem<{ id?: string }>(key)));
    const heroes = stored.filter((hero): hero is { id?: string } => !!hero && hero.id != null);
    if (heroes.length === 0) return;
    store.dispatch(hydrateHeroDetails(heroes as never));
    // اللي لسه مقروء من التخزين مش محتاج يتكتب تاني.
    lastDetails = (store.getState() as unknown as RootState).heroes.details;
  } catch {
    // الكاش المحلي مساعد بس؛ لو فشل التطبيق بيكمّل عادي.
  }
}

// --- 6. إنشاء وتصدير الـ Persistor ---
export const persistor = persistStore(store);

// --- 7. تصدير أنواع البيانات (Types) لسهولة الاستخدام مع TypeScript ---
// export type RootState = ReturnType<typeof store.getState>;
export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
