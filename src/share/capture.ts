// src/share/capture.ts
//
// كابتشر الشاشة على الموبايل: react-native-view-shot بيصوّر الـView كامل
// (مش الجزء الظاهر بس)، فبنصوّر محتوى السكرول كله مرة واحدة وبعدين البوستر
// بيقصّه بانلات بمقاس شاشة الجهاز.
//
// ⚠️ react-native-view-shot موديول نيتيف، والأوتا مابتقدرش تضيف كود نيتيف.
// لو الباينري المثبّت مش فيه الموديول، أي `import` ثابت للموديول بيرمي
// استثناء **وقت تحميل الموديول** (TurboModuleRegistry.getEnforcing('RNViewShot'))
// وده بيقتل التطبيق كله عند الفتح (app:require) قبل ما أي شاشة ترسم،
// وexpo-updates بيرجع للباندل المدمج — يعني المستخدم بيشوف النسخة القديمة
// وكأن التحديث «اتلغى». عشان كده بنحمّل الموديولين النيتيف بالـrequire
// جوّه try/catch وقت الاستخدام، مش import ثابت.

import { CapturedImage, captureScaleFor } from "./types";

export { captureScaleFor };

type AnyRef = { current: unknown };

type CaptureRefFn = (
  view: unknown,
  options?: {
    format?: "png" | "jpg" | "webm" | "raw";
    quality?: number;
    result?: "tmpfile" | "base64" | "data-uri";
    width?: number;
    height?: number;
  },
) => Promise<string>;

type SharingModule = {
  isAvailableAsync: () => Promise<boolean>;
  shareAsync: (url: string, options?: Record<string, unknown>) => Promise<void>;
};

let captureRefImpl: CaptureRefFn | null = null;
let captureRefLoaded = false;

/** بترجّع الدالة لو الموديول موجود في الباينري، وnull لو مش موجود. */
function loadViewShot(): CaptureRefFn | null {
  if (captureRefLoaded) return captureRefImpl;
  captureRefLoaded = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("react-native-view-shot") as { captureRef?: CaptureRefFn };
    captureRefImpl = typeof mod?.captureRef === "function" ? mod.captureRef : null;
  } catch {
    captureRefImpl = null;
  }
  return captureRefImpl;
}

let sharingImpl: SharingModule | null = null;
let sharingLoaded = false;

function loadSharing(): SharingModule | null {
  if (sharingLoaded) return sharingImpl;
  sharingLoaded = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-sharing") as SharingModule;
    sharingImpl = typeof mod?.shareAsync === "function" ? mod : null;
  } catch {
    sharingImpl = null;
  }
  return sharingImpl;
}

/** هل الكابتشر متاح على النسخة اللي شغالة دلوقتي؟ (الباينري فيه الموديول) */
export function isCaptureAvailable(): boolean {
  return loadViewShot() !== null;
}

export async function captureView(
  ref: AnyRef,
  width: number,
  height: number,
  preferredScale = 2,
): Promise<CapturedImage> {
  const captureRef = loadViewShot();
  if (!captureRef) throw new Error("capture-unavailable");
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

/**
 * مشاركة الصورة من شيت المشاركة بتاع النظام.
 * `fileName` بيتستخدم على الويب بس (اسم ملف التحميل) — على الموبايل شيت
 * النظام هو اللي بيسمّي الملف، فالتوقيع واحد في النسختين عشان النداء مايفرقش.
 */
export async function shareImage(uri: string, fileName = "hok-hub-poster.png"): Promise<boolean> {
  const sharing = loadSharing();
  if (!sharing) return false;
  const available = await sharing.isAvailableAsync();
  if (!available) return false;
  await sharing.shareAsync(uri, {
    mimeType: "image/png",
    dialogTitle: `مشاركة ${fileName}`,
    UTI: "public.png",
  });
  return true;
}
