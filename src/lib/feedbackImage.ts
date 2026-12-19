// src/lib/feedbackImage.ts
//
// صورة مرفقة مع رسالة «تواصل معنا».
// الباكت `feedback-images` خاص (private): التطبيق بيرفع، والأدمن بس بيقرأ
// بـsigned URL. المسار لازم يطابق سياسة الـstorage:
//   feedback/<uuid>/<اسم الملف>
// (السياسة بتشترط إن أول فولدر = feedback، والتاني = uuid).
//
// الصورة بتتصغّر قبل الرفع: أقصى عرض 1280px، JPEG بجودة 0.7، وبعدها لو
// الحجم لسه أكبر من الهدف بنعيد الضغط بجودة أقل (مرتين كحد أقصى).

import * as FileSystem from "expo-file-system/legacy";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from "./supabaseClient";

export const FEEDBACK_BUCKET = "feedback-images";
export const FEEDBACK_IMAGE_MAX_WIDTH = 1280;
/** لو الصورة لسه فوق الهدف بعد الضغط، بنصغّرها للعرض ده. */
export const FEEDBACK_IMAGE_FALLBACK_WIDTH = 1024;
export const FEEDBACK_IMAGE_FALLBACK_QUALITY = 0.55;
export const FEEDBACK_IMAGE_QUALITY = 0.7;
/** الهدف اللي بنحاول نوصله بعد الضغط. */
export const FEEDBACK_IMAGE_TARGET_BYTES = 200 * 1024;
/** أقصى حجم بنقبله من اختيار المستخدم قبل الضغط (نفس سقف الباكت). */
export const FEEDBACK_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** مدة صلاحية لينك الصورة في لوحة الأدمن. */
export const FEEDBACK_SIGNED_URL_TTL_SECONDS = 60 * 60;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * مسار التخزين لصورة رسالة. الفولدر التاني لازم يبقى uuid عشان يعدّي سياسة
 * الرفع؛ بنستخدم معرّف المستخدم لو موجود، وإلا uuid عشوائي للزائر.
 */
export const buildFeedbackImagePath = (
  folderId: string,
  stamp: number = Date.now(),
  suffix: string = Math.random().toString(36).slice(2, 10),
): string => {
  const folder = UUID_RE.test(folderId) ? folderId.toLowerCase() : randomUuid();
  return `feedback/${folder}/${stamp}-${suffix}.jpg`;
};

/** مسار صورة جاي من الداتا: بنتحقق منه قبل ما نطلب لينك موقّع. */
export const isFeedbackImagePath = (path: string | null | undefined): boolean => {
  if (!path) return false;
  const parts = path.split("/");
  return (
    parts.length === 3 && parts[0] === "feedback" && UUID_RE.test(parts[1]) && parts[2].length > 0
  );
};

/** نتيجة `admin_delete_feedback` بترجّع مسارات الصور — بننضّفها قبل المسح. */
export const collectFeedbackImagePaths = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === "string" && isFeedbackImagePath(item),
  );
};

export const randomUuid = (): string => {
  const hex = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += "-";
    else if (i === 14) out += "4";
    else out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
};

const sizeOf = async (uri: string): Promise<number> => {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return blob.size;
  } catch {
    try {
      const info = await FileSystem.getInfoAsync(uri);
      return info.exists && typeof info.size === "number" ? info.size : 0;
    } catch {
      return 0;
    }
  }
};

export type CompressedImage = {
  uri: string;
  width: number;
  height: number;
  bytes: number;
  /** الصورة كـbase64 — بنرفعها من هنا على الويب كمان (fetch على blob: بيهنج). */
  base64?: string;
};

/**
 * بيصغّر الصورة ويضغطها JPEG. بيرجّع الحجم النهائي بالبايت عشان الشاشة
 * تعرضه، والتست يقدر يقيسه.
 */
export const compressFeedbackImage = async (
  uri: string,
  width: number,
  height: number,
): Promise<CompressedImage> => {
  let quality = FEEDBACK_IMAGE_QUALITY;
  const actions =
    width > FEEDBACK_IMAGE_MAX_WIDTH ? [{ resize: { width: FEEDBACK_IMAGE_MAX_WIDTH } }] : [];

  let saved = await manipulateAsync(uri, actions, {
    compress: quality,
    format: SaveFormat.JPEG,
    base64: true,
  });
  let bytes = saved.base64 ? Math.round(saved.base64.length * 0.75) : await sizeOf(saved.uri);

  for (let pass = 0; pass < 2 && bytes > FEEDBACK_IMAGE_TARGET_BYTES; pass++) {
    quality = Math.max(0.4, quality - 0.15);
    saved = await manipulateAsync(saved.uri, [], {
      compress: quality,
      format: SaveFormat.JPEG,
      base64: true,
    });
    bytes = saved.base64 ? Math.round(saved.base64.length * 0.75) : await sizeOf(saved.uri);
  }

  // لو لسه فوق الهدف بعد الجودة الأقل، بننزّل العرض درجة كمان (صورة مفصّلة
  // ممكن تفضل كبيرة عند 1280).
  if (bytes > FEEDBACK_IMAGE_TARGET_BYTES) {
    saved = await manipulateAsync(
      saved.uri,
      [{ resize: { width: FEEDBACK_IMAGE_FALLBACK_WIDTH } }],
      { compress: FEEDBACK_IMAGE_FALLBACK_QUALITY, format: SaveFormat.JPEG, base64: true },
    );
    bytes = saved.base64 ? Math.round(saved.base64.length * 0.75) : await sizeOf(saved.uri);
  }

  return {
    uri: saved.uri,
    width: saved.width || (width > FEEDBACK_IMAGE_MAX_WIDTH ? FEEDBACK_IMAGE_MAX_WIDTH : width),
    height: saved.height || height,
    bytes,
    base64: saved.base64,
  };
};

/** بيرفع الصورة ويرجّع مسارها داخل الباكت (مش لينك — الباكت خاص). */
export const uploadFeedbackImage = async (
  compressed: CompressedImage,
  folderId: string,
): Promise<string> => {
  const path = buildFeedbackImagePath(folderId);

  // مش بنستخدم getSession هنا: نداءها بيعمل deadlock على الويب (الـauth lock)
  // وبيمنع أي طلب يطلع. سياسة الرفع بتسمح للزائر بالمفتاح العام، فبنستخدمه.
  const token = SUPABASE_ANON_KEY;

  const { decode } = await import("base64-arraybuffer");
  const base64 =
    compressed.base64 ??
    (await FileSystem.readAsStringAsync(compressed.uri, {
      encoding: FileSystem.EncodingType.Base64,
    }));
  const bytes = decode(base64);

  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${FEEDBACK_BUCKET}/${path}`;
  // XHR مباشر: fetch لنفس الطلب بيهنج جوه التطبيق على الويب رغم إنه شغال من
  // صفحة عادية — الـXHR بيثبت في الحالتين.
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", SUPABASE_ANON_KEY);
    xhr.setRequestHeader("Content-Type", "image/jpeg");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.timeout = 20000;
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`upload-${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("upload-network"));
    xhr.ontimeout = () => reject(new Error("upload-timeout"));
    xhr.send(bytes);
  });
  return path;
};

/** لينك موقّع مؤقت للعرض في لوحة الأدمن. */
export const createFeedbackImageUrl = async (path: string): Promise<string | null> => {
  if (!isFeedbackImagePath(path)) return null;
  const { data, error } = await supabase.storage
    .from(FEEDBACK_BUCKET)
    .createSignedUrl(path, FEEDBACK_SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
};

/** نص الحجم للعرض: «١٨٤ ك.ب» بلاتيني زي باقي أرقام التطبيق. */
export const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} بايت`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${kb} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
};
