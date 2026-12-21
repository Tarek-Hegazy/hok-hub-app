// src/config/site.ts
//
// أصل الموقع اللي بيستضيف التطبيق. صفحات الخصوصية والشروط بتعيش على الموقع
// نفسه (public/privacy و public/terms)، فالتطبيق بيفتح نفس اللينك بدل ما
// يكرر النص جواه — مصدر واحد للنص المنشور.
//
// على الويب بناخد الأصل الحقيقي من المتصفح، فاللينك بيشتغل على أي دومين
// (preview أو production) من غير ما نثبّت دومين هنا.

import { Platform } from "react-native";

// TODO: تأكيد دومين الإنتاج قبل نشر نسخة الموبايل. النسخة الويب مش بتستخدم
// القيمة دي أصلًا لأنها بتاخد window.location.origin.
const NATIVE_FALLBACK_ORIGIN = "https://hok-hub-app.vercel.app";

export const SITE_ORIGIN: string = (() => {
  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return NATIVE_FALLBACK_ORIGIN;
})();

export const privacyUrl = () => `${SITE_ORIGIN}/privacy/`;
export const termsUrl = () => `${SITE_ORIGIN}/terms/`;

// صفحة التطبيق على جوجل بلاي. القيمة اللي بتتحكم فعليًا في زرار «تحديث» جوه
// التطبيق هي صف app.store_url في جدول ui_strings (بتتغير من اللوحة)، ودي
// احتياطية بس لو الصف فاضي. الصفحة نفسها مش موجودة قبل النشر.
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.hokhub.app";
