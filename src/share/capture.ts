// src/share/capture.ts
//
// كابتشر الشاشة على الموبايل: react-native-view-shot بيصوّر الـView كامل
// (مش الجزء الظاهر بس)، فبنصوّر محتوى السكرول كله مرة واحدة وبعدين البوستر
// بيقصّه بانلات بمقاس شاشة الجهاز.
//
// ملاحظة مهمة: react-native-view-shot موديول نيتيف، فالتحديث اللي بيضيفه
// بيحتاج build جديد (مش أوتا). لو الموديول مش موجود في الباينري الحالي
// (نسخة أقدم من التطبيق) بنرجّع خطأ واضح بدل ما الكراش يحصل.

import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";

import { CapturedImage, captureScaleFor } from "./types";

export { captureScaleFor };

type AnyRef = { current: unknown };

function loadViewShot() {
  // الاستيراد ثابت فوق (الموديول بيتحل وقت البناء)، لكن لو الباينري القديم
  // مش فيه الموديول بندّي رسالة مفهومة بدل استثناء غامض.
  try {
    return captureRef;
  } catch {
    return null;
  }
}

export async function captureView(
  ref: AnyRef,
  width: number,
  height: number,
  preferredScale = 2,
): Promise<CapturedImage> {
  if (!loadViewShot()) throw new Error("capture-unavailable");
  if (!width || !height) throw new Error("capture-no-size");
  const scale = captureScaleFor(width, height, preferredScale);
  const outWidth = Math.round(width * scale);
  const outHeight = Math.round(height * scale);
  const uri = await captureRef(ref as never, {
    format: "png",
    quality: 1,
    result: "tmpfile",
    width: outWidth,
    height: outHeight,
  });
  return { uri, width: outWidth, height: outHeight };
}

/** مشاركة الصورة من شيت المشاركة بتاع النظام. */
export async function shareImage(uri: string): Promise<boolean> {
  const available = await Sharing.isAvailableAsync();
  if (!available) return false;
  await Sharing.shareAsync(uri, {
    mimeType: "image/png",
    dialogTitle: "مشاركة البوستر",
    UTI: "public.png",
  });
  return true;
}
