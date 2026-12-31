// src/share/shareApp.ts
//
// شير التطبيق نفسه (لينك Play) — ده المسار الوحيد اللي بيفتح share sheet
// حقيقي. باقي نقاط الشير (البوستر/الهيدر/الزرار العايم) بتطلّع توست
// «الخاصية دي في التحديث القادم» من shareComingSoon.
//
// - أندرويد/iOS: Share.share من react-native بيفتح شيت النظام، واللينك جوه النص.
// - الويب: navigator.share مش موجود في المتصفحات المكتبية؛ لو رفض بننسخ اللينك
//   ونقول للمستخدم — مفيش تعليق ولا شاشة فاضية في أي حالة.
// - اللينك من storeLink (نفس الباكدج com.hokhub.app)، فبيفضل صح في الاختبار
//   المغلق وبعد النشر، ومش مكتوب هنا تاني.

import { Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";

import { PLAY_STORE_WEB_URL } from "../lib/storeLink";

export const APP_SHARE_TITLE = "HOK Hub";
/** الجملة اللي بتتشارك مع اللينك. */
export const APP_SHARE_TEXT = "جرّب HOK Hub — كل ما يخص هوك في مكان واحد";
export const APP_SHARE_MESSAGE = `${APP_SHARE_TEXT}\n${PLAY_STORE_WEB_URL}`;

/**
 * بيفتح share sheet بلينك التطبيق. مابيرميش استثناء أبدًا: أي فشل بيتحوّل
 * لنسخ اللينك + توست، عشان الضغط ما يعلّقش التطبيق.
 */
export async function shareApp(): Promise<void> {
  try {
    const result = await Share.share(
      {
        message: APP_SHARE_MESSAGE,
        title: APP_SHARE_TITLE,
        // iOS بياخد اللينك في حقل لوحده عشان يظهر كمعاينة، وأندرويد بياخده
        // جوّه الرسالة (السلوك الافتراضي).
        ...(Platform.OS === "ios" ? { url: PLAY_STORE_WEB_URL } : {}),
      },
      { dialogTitle: APP_SHARE_TITLE },
    );
    if (result.action === Share.dismissedAction) return;
  } catch {
    // مفيش share sheet متاح (متصفح مكتبي، أو جهاز من غير تطبيق شير).
    try {
      await Clipboard.setStringAsync(PLAY_STORE_WEB_URL);
      Toast.show({
        type: "info",
        text1: "اللينك اتنسخ",
        text2: "ابعت اللينك لأي حد تحبه.",
      });
    } catch {
      Toast.show({
        type: "error",
        text1: "مش قادر أفتح الشير",
        text2: "جرّب تاني بعد لحظة.",
      });
    }
  }
}
