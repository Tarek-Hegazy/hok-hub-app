// src/lib/storeLink.ts
//
// فتح صفحة التطبيق على جوجل بلاي. الأندرويد بيروح على الـintent بتاع المتجر
// (market://details?id=...) عشان يفتح على المتجر نفسه، ولو الجهاز مفيهوش
// متجر بلاي (تابلت صيني، متصفح، ويب) بنرجع للينك الـhttps.
//
// الاثنين بيشاوروا على نفس الباكدج: com.hokhub.app.

import { Linking, Platform } from "react-native";

export const PLAY_STORE_PACKAGE = "com.hokhub.app";
export const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;
export const PLAY_STORE_MARKET_URL = `market://details?id=${PLAY_STORE_PACKAGE}`;

const isPlayUrl = (url: string) =>
  url.startsWith("market://") || url.includes("play.google.com/store/apps/details");

/**
 * بيفتح المتجر ويرجّع true لو اتفتح حاجة فعلاً.
 * `override` = اللينك اللي جاي من السيرفر (app.store_url)؛ لو فاضي أو مش لينك
 * متجر بنستخدم لينك التطبيق الافتراضي.
 */
export async function openStoreListing(override?: string | null): Promise<boolean> {
  const custom = (override ?? "").trim();

  // لينك مخصص مش بتاع المتجر: بنفتحه زي ما هو.
  if (custom && !isPlayUrl(custom)) {
    try {
      await Linking.openURL(custom);
      return true;
    } catch {
      return false;
    }
  }

  const webUrl =
    custom && isPlayUrl(custom) && custom.startsWith("http") ? custom : PLAY_STORE_WEB_URL;

  if (Platform.OS === "android") {
    try {
      if (await Linking.canOpenURL(PLAY_STORE_MARKET_URL)) {
        await Linking.openURL(PLAY_STORE_MARKET_URL);
        return true;
      }
    } catch {
      // مفيش متجر بلاي: بنكمل على الـhttps.
    }
  }

  try {
    await Linking.openURL(webUrl);
    return true;
  } catch {
    return false;
  }
}
