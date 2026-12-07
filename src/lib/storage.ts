// src/lib/storage.ts

// 🔹 1. امسح السطر ده (أو هو اتمسح خلاص)
// import { EncodingType } from "expo-file-system";

// 🔹 2. خلي السطر ده بس
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { v4 as uuidv4 } from "uuid";
import { supabase } from "./supabaseClient";

/**
 * دالة لرفع صورة واحدة لأي Bucket
 */
export const uploadImage = async (
  bucketName: string,
  localUri: string,
  userId: string
): Promise<string> => {
  try {
    // 1. قراءة الصورة
    const base64 = await FileSystem.readAsStringAsync(localUri, {
      // --- 🔹 3. التعديل الأهم هنا 🔹 ---
      encoding: FileSystem.EncodingType.Base64, // (بقينا بنجيبه من FileSystem)
    });

    // 2. تحديد نوع واسم الملف
    const fileExt = localUri.split(".").pop() || "jpg";
    const contentType = `image/${fileExt}`;
    const fileName = `${uuidv4()}.${fileExt}`;
    const filePath = `${userId}/${fileName}`;

    // 3. رفع الصورة لـ Supabase
    const { data, error: uploadError } = await supabase.storage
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
  } catch (error) {
    console.error("Error uploading image:", error);
    throw new Error("فشل رفع الصورة");
  }
};

/**
 * دالة لمسح صورة واحدة من أي Bucket
 * (زي ما هي بالظبط من المرة اللي فاتت)
 */

export const deleteImage = async (
  bucketName: string,
  publicUrl: string
): Promise<void> => {
  try {
    // ✅ 1. تحقق من صحة اللينك
    if (!publicUrl || publicUrl.trim() === "") {
      console.warn("deleteImage called with empty or null URL. Skipping.");
      return;
    }

    // ✅ 2. استخراج المسار الفعلي داخل الباكت
    const path = publicUrl.split(`/object/public/${bucketName}/`).pop();
    if (!path) {
      throw new Error(
        `❌ Invalid public URL, cannot extract path: ${publicUrl}`
      );
    }

    console.log("🧩 [deleteImage] Extracted path:", path);

    // ✅ 3. تنفيذ عملية المسح
    const { data, error } = await supabase.storage
      .from(bucketName)
      .remove([path]);

    if (error) {
      console.error("🔥 [deleteImage] Error:", error.message);
      throw new Error(`فشل مسح الصورة: ${error.message}`);
    }

    console.log("✅ [deleteImage] Successfully deleted:", path);

    // ✅ 4. (اختياري) التحقق من الحالة بعد الحذف
    const { data: remainingFiles, error: listError } = await supabase.storage
      .from(bucketName)
      .list(path.split("/")[0]); // بنجيب محتويات الفولدر اللي كان فيه الصورة

    console.log("📂 [deleteImage] Remaining files in folder:", remainingFiles);
    if (listError) console.warn("⚠️ Error while listing folder:", listError);
  } catch (error: any) {
    console.error("💥 [deleteImage] Exception:", error.message);
    throw new Error(`فشل مسح الصورة: ${error.message}`);
  }
};
