// src/lib/offlineCache.ts
//
// كاش بسيط لآخر داتا ناجحة، عشان الشاشات اللي بتقرا من السيرفر تفضل تعرض
// حاجة معقولة من غير نت بدل شاشة فاضية. التخزين هو AsyncStorage الموجود
// (نفس اللي redux-persist بيستخدمه).
//
// القاعدة: القراءة والكتابة عمرها ما تكسر الشاشة — كل عملية ملفوفة في try/catch
// وبترجع null/تسكت لو فشلت.

import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFIX = "hok-cache:";

const keyFor = (key: string) => `${PREFIX}${key}`;

export async function saveCache<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(key), JSON.stringify(value));
  } catch {
    // الكاش رفاهية: فشل الحفظ مش مشكلة للمستخدم.
  }
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(key));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function removeCache(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(keyFor(key));
  } catch {
    // نفس الكلام.
  }
}

/** مفاتيح الكاش المستخدمة، في مكان واحد عشان تفضل واضحة. */
export const CACHE_KEYS = {
  // كل مفتاح بيتخزن باسم صاحبه: تسجيل خروج ودخول بحساب تاني على نفس الجهاز
  // مايعرضش بيانات الحساب اللي قبله.
  teams: (userId: string) => `teams:${userId}`,
  teamMessages: (userId: string, teamId: string) => `team-messages:${userId}:${teamId}`,
  communityEvents: "community-events",
  buildCompareItems: "build-compare-items:v4",
  redeemCodes: "redeem-codes",
  // نصوص الواجهة وإعداداتها وأقسام الرئيسية: صغيرة وبتتقرا في كل فتحة،
  // فبتتخزن مع نسختها ومابتتنزّلش غير لما نسختها تتغيّر.
  uiStrings: "ui-strings:v1",
  heroOverrides: "hero-content-overrides:v1",
  appSettings: "app-settings:v1",
  homeSections: "home-sections:v1",
  freeBlocks: "free-screen-blocks:v1",
  recipeComponents: "recipe-components:v1",
  sections: "sections:v1",
  // شرائح كاروسيل الرئيسية: نص خفيف (روابط + عناوين) عشان أول فتح أوفلاين
  // يعرض آخر شرائح معروفة بدل ما يرجع للشرائح المدمجة أو مكان فاضي.
  carousel: "carousel-items",
  // قايمة الأبطال الخفيفة (الاسم/الصورة/الدور/المسار/التيير): redux-persist
  // بيحفظ الأبطال بس لو الكتابة نجحت، ولما تفشل القايمة بتبقى فاضية أوفلاين
  // فالشاشة بتطلب نت. الكاش ده مستقل وصغير، فالشاشة بتشتغل من غير شبكة.
  heroesList: "heroes-list",
} as const;

/** آخر ٥٠ رسالة لكل فريق (الأحدث)، والكاش بيتمسح الأقدم لوحده. */
export const TEAM_MESSAGES_CACHE_LIMIT = 50;
/** آخر ٢٠ حدث مجتمع. */
export const COMMUNITY_EVENTS_CACHE_LIMIT = 20;

/** بيمسح كاش حساب معيّن (بيتنادى عند تسجيل الخروج). */
export async function purgeUserCache(userId: string): Promise<void> {
  await Promise.all([removeCache(`teams:${userId}`), removeCache(`profile:${userId}`)]);
  const allKeys = await AsyncStorage.getAllKeys();
  const messageKeys = allKeys.filter((key) => key.startsWith(`${PREFIX}team-messages:${userId}:`));
  if (messageKeys.length) await AsyncStorage.multiRemove(messageKeys);
}
