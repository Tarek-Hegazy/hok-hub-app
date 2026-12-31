// src/share/shareApp.ts
//
// شير التطبيق نفسه (لينك Play) — ده المسار الوحيد اللي بيفتح share sheet
// حقيقي. باقي نقاط الشير (البوستر/الهيدر/الزرار العايم) بتطلّع توست
// «الخاصية دي في التحديث القادم» من shareComingSoon.
//
// الترتيب (طلب طارق ٣١ ديسمبر):
//   ١) موبايل: Share.share من react-native → شيت النظام.
//   ٢) ويب: navigator.share (Web Share API) → شيت النظام على كروم أندرويد
//      وSafari/iOS. قبل كده كان النسخ بياخد الدور على الويب.
//   ٣) آخر حل بس: نسخ اللينك، وبنتكلم بصراحة إنه بديل لأن المتصفح مش بيدعم
//      المشاركة — مش بنقول «اللينك اتنسخ» كأنها النتيجة الطبيعية.
//
// اللينك من storeLink (نفس الباكدج com.hokhub.app)، فبيفضل صح في الاختبار
// المغلق وبعد النشر، ومش مكتوب هنا تاني.

import { Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";

import { PLAY_STORE_WEB_URL } from "../lib/storeLink";

export const APP_SHARE_TITLE = "HOK Hub";
/**
 * نص المشاركة (اتفق عليه طارق ٣١ ديسمبر): اسم التطبيق + سطر تعريف + دعوة
 * التحميل، وبعده اللينك. السطر الأخير مقصود قبل اللينك عشان الشيت يقراه
 * كجملة واحدة.
 */
export const APP_SHARE_TEXT =
  "HOK Hub — أول مجتمع عربي لـ Honor of Kings\n" +
  "أبطال ومعدات وبيلدات وتير ليست وأدوات مقارنة، كل حاجة في مكان واحد.\n" +
  "حمّله من هنا:";
export const APP_SHARE_MESSAGE = `${APP_SHARE_TEXT}\n${PLAY_STORE_WEB_URL}`;

type WebShareNavigator = Navigator & {
  share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
};

/**
 * Web Share API. بيرجّع true لو الشيت فتح واتقفل (أو المستخدم لغى)،
 * وfalse لو المتصفح مش بيدعمها أو الشيت فشل — ساعتها بنكمّل للنسخ.
 */
async function webShare(): Promise<boolean> {
  const nav = typeof navigator !== "undefined" ? (navigator as WebShareNavigator) : null;
  if (!nav || typeof nav.share !== "function") return false;
  try {
    // النص بدون اللينك + اللينك في حقل url: كده تطبيقات المشاركة بتحط
    // اللينك مرة واحدة بدل ما يتكرر.
    await nav.share({ title: APP_SHARE_TITLE, text: APP_SHARE_TEXT, url: PLAY_STORE_WEB_URL });
    return true;
  } catch (error) {
    // إلغاء المستخدم للشيت بنفسه مش فشل، ومش عايزين نطلّع نسخ وراه.
    const name = (error as { name?: string } | null)?.name;
    return name === "AbortError";
  }
}

/** آخر حل: نسخ اللينك بنص واضح إنه بديل. */
async function copyFallback(): Promise<void> {
  try {
    await Clipboard.setStringAsync(PLAY_STORE_WEB_URL);
    Toast.show({
      type: "info",
      text1: "المتصفح ده مش بيدعم المشاركة",
      text2: "اللينك اتنسخ — تقدر تلصقه في أي مكان.",
    });
  } catch {
    Toast.show({
      type: "error",
      text1: "مش قادر أشارك اللينك",
      text2: "جرّب تاني بعد لحظة.",
    });
  }
}

/**
 * بيفتح share sheet بلينك التطبيق. مابيرميش استثناء أبدًا، ومابيسيبش الشاشة
 * معلّقة في أي حالة.
 */
export async function shareApp(): Promise<void> {
  // ١) موبايل: شيت النظام من react-native.
  if (Platform.OS !== "web") {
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
      return;
    } catch {
      await copyFallback();
      return;
    }
  }

  // ٢) ويب: Web Share API الأول — دي اللي بتطلّع شيت النظام على الموبايل.
  if (await webShare()) return;

  // ٣) آخر حل: نسخ بنص بيقول إنه بديل.
  await copyFallback();
}
