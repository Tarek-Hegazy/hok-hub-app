import React from "react";

import StartupSplash from "../components/shared/StartupSplash";

/**
 * شاشة «التحميل» اللي بيستخدمها الراوتر. بترسم نفس شاشة الافتتاح الموحّدة
 * (لوجو + لودينج + ذكر) عشان المسار من الافتتاح للتطبيق يبقى شاشة واحدة
 * بألوان الثيم، من غير شاشة فاضية في النص.
 */
export default function SplashScreen() {
  return <StartupSplash />;
}
