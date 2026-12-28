// src/lib/storage.ts

// 🔹 1. امسح السطر ده (أو هو اتمسح خلاص)
// import { EncodingType } from "expo-file-system";

// 🔹 2. خلي السطر ده بس
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { supabase } from "./supabaseClient";
import { SUPABASE_URL } from "@env";

/**
 * مولّد UUID v4 بسيط بـJS — من غير crypto.getRandomValues.
 * السبب: بوليفيل react-native-get-random-values موديول نيتيف مش في الـAPK الحالي،
 * واستيراده بيكسر باندل الأوتا. بديل JS كفاية لأسماء ملفات الصور.
 * (لو رجعنا للبوليفيل في بيلد APK جديد، نرجّع مكتبة uuid ونشيل الدالة دي.)
 */
const uuidv4 = (): string =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });

/**
 * دالة لرفع صورة واحدة لأي Bucket
 */
export const uploadImage = async (
  bucketName: string,
  localUri: string,
  userId: string,
): Promise<string> => {
  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || authData.user?.id !== userId) {
      throw new Error("Unauthorized image upload.");
    }
    // 1. قراءة الصورة
    const base64 = await FileSystem.readAsStringAsync(localUri, {
      // --- 🔹 3. التعديل الأهم هنا 🔹 ---
      encoding: FileSystem.EncodingType.Base64, // (بقينا بنجيبه من FileSystem)
    });

    // 2. تحديد نوع واسم الملف
    const fileExt = localUri.split(".").pop() || "jpg";
    const contentType = fileExt === "jpg" ? "image/jpeg" : `image/${fileExt}`;
    const fileName = `${uuidv4()}.${fileExt}`;
    const filePath = `${userId}/${fileName}`;

    // 3. رفع الصورة لـ Supabase
    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, decode(base64), { contentType });

    if (uploadError) {
      throw uploadError;
    }

    // 4. جلب اللينك العام (Public URL)
    const {
      data: { publicUrl },
    } = supabase.storage.from(bucketName).getPublicUrl(filePath);

    return publicUrl;
  } catch {
    throw new Error("فشل رفع الصورة");
  }
};

/**
 * دالة لمسح صورة واحدة من أي Bucket
 * (زي ما هي بالظبط من المرة اللي فاتت)
 */

export const deleteImage = async (bucketName: string, publicUrl: string): Promise<void> => {
  try {
    // ✅ 1. تحقق من صحة اللينك
    if (!publicUrl || publicUrl.trim() === "") {
      return;
    }

    // ✅ 2. استخراج المسار الفعلي داخل الباكت
    const assetUrl = new URL(publicUrl);
    const trustedOrigin = new URL(
      SUPABASE_URL || (supabase as unknown as { supabaseUrl?: string }).supabaseUrl || "",
    ).origin;
    const pathPrefix = `/storage/v1/object/public/${bucketName}/`;
    if (assetUrl.origin !== trustedOrigin || !assetUrl.pathname.startsWith(pathPrefix)) {
      throw new Error("Invalid storage URL.");
    }
    const path = decodeURIComponent(assetUrl.pathname.slice(pathPrefix.length));
    if (!path || path.split("/").some((segment) => segment === "..")) {
      throw new Error("Invalid storage path.");
    }

    // ✅ 3. تنفيذ عملية المسح
    const { error } = await supabase.storage.from(bucketName).remove([path]);

    if (error) {
      throw new Error("فشل مسح الصورة.");
    }
  } catch {
    throw new Error("فشل مسح الصورة.");
  }
};

/**
 * Upload that also works on web, where picker/manipulator URIs are
 * blob:/data: and the native file-system reader cannot read them.
 */
export const uploadImageAnywhere = async (
  bucketName: string,
  localUri: string,
  userId: string,
): Promise<string> => {
  const { Platform } = await import("react-native");
  if (Platform.OS !== "web") {
    return uploadImage(bucketName, localUri, userId);
  }
  const response = await fetch(localUri);
  const blob = await response.blob();
  const contentType = blob.type || "image/jpeg";
  const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const { error } = await supabase.storage.from(bucketName).upload(path, blob, { contentType });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(bucketName).getPublicUrl(path);
  return data.publicUrl;
};
