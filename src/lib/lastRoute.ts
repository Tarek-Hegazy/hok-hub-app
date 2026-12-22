// src/lib/lastRoute.ts
//
// آخر شاشة وقف عندها المستخدم. الهدف: لو التطبيق اتعمله reload لأي سبب
// (تحديث، قفل من النظام، كراش)، يرجع لنفس الشاشة بدل ما يرميه على الهوم.
// بيتخزن الاسم والبارامز بس — مفيش أي بيانات حساسة.

import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "hokhub:last-route:v1";

export interface LastRoute {
  name: string;
  params?: Record<string, unknown>;
  at: number;
}

// الشاشات اللي مالهاش لازمة نرجع لها: الدخول والأونبوردنج والتحميل.
const SKIP = new Set([
  "Auth",
  "Login",
  "SignUp",
  "ForgotPassword",
  "RecoveryCode",
  "ResetPassword",
  "ProfileSetup",
  "Onboarding",
  "Splash",
  "GuestApp",
  "Tabs",
  "MainApp",
]);

export const isRestorableRoute = (name: string | undefined | null): boolean =>
  Boolean(name) && !SKIP.has(String(name));

let lastWrite = 0;

export async function saveLastRoute(name: string, params?: unknown): Promise<void> {
  if (!isRestorableRoute(name)) return;
  // مش بنكتب مع كل حركة سكرول/تاب — مرة كل ثانية كفاية.
  const now = Date.now();
  if (now - lastWrite < 1000) return;
  lastWrite = now;
  try {
    const payload: LastRoute = {
      name,
      params: (params && typeof params === "object" ? params : {}) as Record<string, unknown>,
      at: now,
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    // التخزين مش متاح: بنكمل عادي من غير استعادة.
  }
}

export async function readLastRoute(): Promise<LastRoute | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastRoute;
    if (!parsed?.name || !isRestorableRoute(parsed.name)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearLastRoute(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // تجاهل
  }
}
