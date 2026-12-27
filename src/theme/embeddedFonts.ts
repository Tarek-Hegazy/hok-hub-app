// src/theme/embeddedFonts.ts
//
// من بيلد versionCode 8 الخطوط (Tajawal) بقت **مدمجة جوه الـAPK نفسه** عن طريق
// إضافة expo-font في app.json (assets/fonts/*.ttf) — يعني الخط متاح من أول فريم
// من غير أي تحميل ولا إنترنت ولا انتظار.
//
// الأوتا JS بس: الباينري القديم (versionCode 7) مالوش الخطوط دي مدمجة، فعليه
// بنفضل نحمّل نفس الملفات من باندل الجافاسكريبت زي ما كنا بنعمل. البوابة على
// رقم البيلد النيتيف (Constants.nativeBuildVersion) مش على رقم النسخة اللي
// جوه الأوتا، عشان أوتا جديدة على باينري قديم تفضل تشتغل بالطريقة القديمة.

import { Platform } from "react-native";
import Constants from "expo-constants";

/** أول versionCode فيه الخطوط مدمجة نيتيف. */
export const EMBEDDED_FONTS_BUILD = 8;

export function fontsAreEmbedded(): boolean {
  if (Platform.OS === "web") return false;
  try {
    const build = Number(Constants.nativeBuildVersion ?? 0);
    return Number.isFinite(build) && build >= EMBEDDED_FONTS_BUILD;
  } catch {
    return false;
  }
}
