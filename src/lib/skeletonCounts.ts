// src/lib/skeletonCounts.ts
//
// عدد بلوكات السكلتون بيتبع آخر عدد حقيقي شافه المستخدم، مش رقم ثابت في الكود:
// لو الرئيسية فيها ٣ كروت يبانوا ٣، ولو بقوا ٤ يبانوا ٤، ولو فريق واحد بس
// يبان سكلتون واحد. المصدر هو نفس الكاش المحلي اللي الشاشات بتقرأ منه.
//
// أول فتحة (مفيش أي كاش) بنستخدم رقم افتراضي معقول: ٤ كروت أقسام (طارق ناوي
// يضيف الأركان فالكروت هتبقى ٤)، و٣ لصف الأدوات والفرق لأنهم ٣ في المحتوى
// الحالي. الرقم بيعطي إحساس بالامتلاء من غير ما يبان غلط لو المحتوى قل أو زاد.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "hok-cache:skeleton-counts:v1";

export interface SkeletonCounts {
  /** كروت الأقسام في الرئيسية. */
  homeCards: number;
  /** صف كروت الأدوات في الرئيسية. */
  toolCards: number;
  /** بوستات الأحداث. */
  events: number;
  /** كروت الفرق. */
  teams: number;
}

export const SKELETON_DEFAULTS: SkeletonCounts = {
  homeCards: 4,
  toolCards: 3,
  events: 3,
  teams: 3,
};

const LIMITS: Record<keyof SkeletonCounts, [number, number]> = {
  homeCards: [1, 8],
  toolCards: [1, 6],
  events: [1, 6],
  teams: [1, 8],
};

function clamp(key: keyof SkeletonCounts, value: unknown): number {
  const [min, max] = LIMITS[key];
  const numeric = Math.round(Number(value));
  if (!Number.isFinite(numeric)) return SKELETON_DEFAULTS[key];
  return Math.min(max, Math.max(min, numeric));
}

let cached: SkeletonCounts | null = null;

/** آخر عدد معروف (من الذاكرة لو مقروء قبل كده، وإلا من الكاش، وإلا الافتراضي). */
export async function readSkeletonCounts(): Promise<SkeletonCounts> {
  if (cached) return cached;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SkeletonCounts>;
      cached = {
        homeCards: clamp("homeCards", parsed.homeCards ?? SKELETON_DEFAULTS.homeCards),
        toolCards: clamp("toolCards", parsed.toolCards ?? SKELETON_DEFAULTS.toolCards),
        events: clamp("events", parsed.events ?? SKELETON_DEFAULTS.events),
        teams: clamp("teams", parsed.teams ?? SKELETON_DEFAULTS.teams),
      };
      return cached;
    }
  } catch {
    // كاش تالف أو مش متاح: الافتراضي.
  }
  cached = { ...SKELETON_DEFAULTS };
  return cached;
}

/**
 * بيحفظ الأعداد اللي اتأكدت من داتا حقيقية. fire-and-forget: عمره ما يوقف
 * شاشة، ولو الحفظ فشل بنكمل بالافتراضي.
 */
export function saveSkeletonCounts(partial: Partial<SkeletonCounts>): void {
  void (async () => {
    try {
      const current = await readSkeletonCounts();
      const next: SkeletonCounts = {
        homeCards: clamp("homeCards", partial.homeCards ?? current.homeCards),
        toolCards: clamp("toolCards", partial.toolCards ?? current.toolCards),
        events: clamp("events", partial.events ?? current.events),
        teams: clamp("teams", partial.teams ?? current.teams),
      };
      cached = next;
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // مش مشكلة: المرة الجاية هنجرب تاني.
    }
  })();
}
