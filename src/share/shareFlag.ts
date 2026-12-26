// src/share/shareFlag.ts
//
// زرار المشاركة العايم في كل شاشة/أداة. طارق طلبه مخفي لحد ما البيلد الجديد
// ينزل (المشاركة نفسها محتاجة موديولات نيتيف). فالتشغيل بيحصل بأي واحدة من
// الطريقتين:
//   - متغير البيئة EXPO_PUBLIC_SHARE_BUTTONS=1 (ويب + موبايل)
//   - على الويب بس: ?share=1 في اللينك (عشان يجرّب من غير بيلد)
// الافتراضي: مقفول.

import { Platform } from "react-native";

function fromEnv(): boolean {
  return process.env.EXPO_PUBLIC_SHARE_BUTTONS === "1";
}

function fromWebParam(): boolean {
  if (Platform.OS !== "web") return false;
  try {
    if (typeof window === "undefined" || !window.location) return false;
    const value = new URLSearchParams(window.location.search).get("share");
    return value === "1" || value === "true";
  } catch {
    return false;
  }
}

/** هل زرار المشاركة العايم ظاهر في الشاشات؟ */
export const shareButtonsEnabled = fromEnv() || fromWebParam();
