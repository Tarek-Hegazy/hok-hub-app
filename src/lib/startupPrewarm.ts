// src/lib/startupPrewarm.ts
//
// تسخين كاش الأوفلاين عند بداية التشغيل: نفس خطوات التحميل الأول، بس من غير
// أي مودال وبتتنفّذ **مرة واحدة لكل تحديث** (OTA) مش مرة واحدة لكل تثبيت.
//
// ليه: التحميل الأول بيحصل مرة واحدة في عمر التثبيت، وأي تحديث بعد كده بيوصل
// وكاش الأوفلاين فاضي — فالمستخدم بيفتح أوفلاين ويلاقي «اتصل بالإنترنت».
// المفتاح هنا بيشيل رقم الـOTA (Updates.updateId) فكل نشرة بتسخّن مرة لوحدها.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Updates from "expo-updates";

import type { AppDispatch } from "../store/store";
import { fetchHeroes } from "../store/slices/heroesSlice";
import { fetchSections } from "../store/slices/sectionsSlice";
import { fetchCarousel } from "../store/slices/carouselSlice";
import { fetchHokFeed } from "../store/slices/hokFeedSlice";
import { fetchEquipment } from "../store/slices/equipmentSlice";
import { fetchSpells } from "../store/slices/spellsSlice";
import { fetchEmblems } from "../store/slices/emblemsSlice";
import { fetchTalents } from "../store/slices/talentsSlice";
import { fetchActiveEvents } from "../store/slices/eventsSlice";
import { CACHE_KEYS } from "./offlineCache";
import { refreshVersionedCache } from "./datasetVersion";
import { supabase } from "./supabaseClient";

const KEY_PREFIX = "hok-cache:prewarm:";

/** مفتاح النسخة الحالية: بيتغيّر مع كل OTA. */
function runKey(): string {
  const id = Updates.updateId || "embedded";
  return `${KEY_PREFIX}${id}`;
}

async function fetchRedeemCodes(): Promise<void> {
  // بإصدار: لو الأكواد ماتغيّرتش مابننزّلهاش تاني، ولو اتغيّرت بنستبدل القديمة.
  await refreshVersionedCache({
    key: CACHE_KEYS.redeemCodes,
    table: "redeem_codes",
    fetchRows: async () => {
      const { data, error } = await supabase
        .from("redeem_codes")
        .select("code,reward,expires_at")
        .order("expires_at", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

async function fetchBuildCompareItems(): Promise<void> {
  await refreshVersionedCache({
    key: CACHE_KEYS.buildCompareItems,
    table: "equipment",
    fetchRows: async () => {
      const { data, error } = await supabase
        .from("equipment")
        // لازم `category` هنا كمان: الكاش ده هو نفسه اللي شاشة مقارنة البيلدات
        // بتقراه، ومن غيره صف فلتر النوع كان بيختفي.
        .select("id,name,image_url,cost,attributes,category");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * بيسخّن الكاش مرة واحدة لكل نسخة. بيتم كل خطوة لوحدها: فشل واحدة مايوقفش
 * الباقي، والمفتاح بيتكتب قبل التشغيل عشان مايتكررش لو التطبيق اتقفل في النص
 * — المحاولة الجاية بتحصل مع النشرة اللي بعدها.
 */
export async function runStartupPrewarm(
  dispatch: AppDispatch,
  connected: boolean | null,
): Promise<void> {
  if (connected !== true) return;
  const key = runKey();
  try {
    if (await AsyncStorage.getItem(key)) return;
    await AsyncStorage.setItem(key, "1");
  } catch {
    // التخزين مش متاح: نكمل من غير علامة.
  }

  const steps: Array<() => Promise<unknown>> = [
    () => dispatch(fetchSections(null)).unwrap(),
    () => dispatch(fetchCarousel(null)).unwrap(),
    () => dispatch(fetchEquipment(null)).unwrap(),
    () => dispatch(fetchSpells(null)).unwrap(),
    () => dispatch(fetchEmblems(null)).unwrap(),
    () => dispatch(fetchTalents(null)).unwrap(),
    () => dispatch(fetchHokFeed(null)).unwrap(),
    () => dispatch(fetchActiveEvents()).unwrap(),
    () => fetchRedeemCodes(),
    () => fetchBuildCompareItems(),
  ];

  for (const step of steps) {
    try {
      await step();
    } catch {
      // خطوة فشلت (شبكة/سيرفر): الباقي بيكمل.
    }
  }

  // الأبطال آخر خطوة (وأهمها للأوفلاين). صور المهارات بتتنزّل من
  // useHeroImagePrefetch بعد ما التفاصيل توصل (مصدر واحد للصور).
  try {
    await dispatch(fetchHeroes(null)).unwrap();
  } catch {
    // الأبطال هيتحاولوا تاني مع النشرة الجاية.
  }
}
