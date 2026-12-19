import { useState } from "react";
import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../lib/supabaseClient";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { fetchProfile, setProfileAvatarUrl } from "../store/slices/profileSlice";
import { useImageBusy, useImageConfirm } from "../components/shared/ImageConfirmProvider";

type UploadResult = { success: boolean; error?: string };

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error ?? "خطأ غير معروف");
}

function getAvatarStoragePath(avatarUrl: string | null): string | null {
  if (!avatarUrl) return null;
  try {
    const pathname = new URL(avatarUrl).pathname;
    const marker = "/storage/v1/object/public/avatars/";
    const markerIndex = pathname.indexOf(marker);
    if (markerIndex < 0) return null;
    return (
      pathname
        .slice(markerIndex + marker.length)
        .split("/")
        .map(decodeURIComponent)
        .join("/") || null
    );
  } catch {
    return null;
  }
}

export function useAvatarUploader() {
  const confirmImage = useImageConfirm();
  const { beginBusy, endBusy } = useImageBusy();
  const [isUploading, setIsUploading] = useState(false);
  const [isPickerOpening, setIsPickerOpening] = useState(false);
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);

  const pickAndUploadAvatar = async (): Promise<UploadResult> => {
    if (!user || !profile) return { success: false, error: "تعذر العثور على ملفك الشخصي." };

    let uploadedPath: string | null = null;
    try {
      setIsPickerOpening(true);
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted)
          return { success: false, error: "يرجى السماح بالوصول إلى معرض الصور لتغيير الصورة." };
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (result.canceled) return { success: false };
      const image = result.assets?.[0];
      if (!image?.uri)
        return { success: false, error: "لم يتمكن التطبيق من قراءة الصورة المحددة." };
      if (image.fileSize && image.fileSize > 5 * 1024 * 1024) {
        return { success: false, error: "اختر صورة حجمها أقل من 5 ميجابايت." };
      }

      setIsPickerOpening(false);
      // معاينة من عندنا قبل الرفع: زر التأكيد بتاع النظام مش واضح.
      if (!(await confirmImage(image.uri, "صورة البروفايل"))) return { success: false };
      // سبينر على الصورة نفسها من هنا لحد ما الرفع يخلص.
      beginBusy(image.uri, "بيتم رفع الصورة…");
      setIsUploading(true);
      const fileExtension = (value?: string | null) =>
        value?.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
      const requestedExtension =
        fileExtension(image.fileName) ||
        image.mimeType?.split("/").pop()?.toLowerCase() ||
        fileExtension(image.uri.split(/[?#]/)[0]) ||
        "jpg";
      const normalizedCandidate = requestedExtension === "jpeg" ? "jpg" : requestedExtension;
      const contentTypeByExtension: Record<string, string> = {
        jpg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
        heic: "image/heic",
      };
      const normalizedExtension = contentTypeByExtension[normalizedCandidate]
        ? normalizedCandidate
        : "jpg";
      const contentType = contentTypeByExtension[normalizedExtension];
      const filePath = `${user.id}/${Date.now()}.${normalizedExtension}`;
      const webFile = (image as ImagePicker.ImagePickerAsset & { file?: Blob }).file;
      const response = webFile ? null : await fetch(image.uri);
      if (response && !response.ok)
        throw new Error(`تعذر قراءة الصورة المحددة (HTTP ${response.status}).`);
      const imageBytes = webFile ? await webFile.arrayBuffer() : await response!.arrayBuffer();
      if (!imageBytes.byteLength) throw new Error("ملف الصورة المحددة فارغ أو غير قابل للقراءة.");

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, imageBytes, {
          contentType,
          upsert: false,
        });
      if (uploadError) throw new Error(`تعذر رفع الصورة: ${uploadError.message}`);
      uploadedPath = filePath;

      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      if (!urlData.publicUrl) throw new Error("تعذر إنشاء رابط للصورة بعد رفعها.");
      const cacheBustedUrl = `${urlData.publicUrl}${urlData.publicUrl.includes("?") ? "&" : "?"}t=${Date.now()}`;

      const { data: updatedProfile, error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: cacheBustedUrl })
        .eq("id", user.id)
        .select("avatar_url")
        .single();
      if (updateError) throw new Error(`تعذر حفظ الصورة في الملف الشخصي: ${updateError.message}`);
      if (!updatedProfile?.avatar_url)
        throw new Error("لم يتم تأكيد تحديث الصورة في الملف الشخصي.");

      dispatch(setProfileAvatarUrl(updatedProfile.avatar_url));
      const oldPath = getAvatarStoragePath(profile.avatar_url);
      if (oldPath?.startsWith(`${user.id}/`) && oldPath !== filePath) {
        try {
          await supabase.storage.from("avatars").remove([oldPath]);
        } catch {
          // Avatar persistence succeeded; cleanup failures are non-blocking.
        }
      }

      await dispatch(fetchProfile({ user, lastSync: null }));
      return { success: true };
    } catch (error) {
      if (uploadedPath) {
        try {
          await supabase.storage.from("avatars").remove([uploadedPath]);
        } catch {
          // Keep the original upload error as the result.
        }
      }
      const message = errorMessage(error);
      return {
        success: false,
        error:
          message.startsWith("تعذر") || message.startsWith("لم ")
            ? message
            : `تعذر تحديث الصورة الشخصية: ${message}`,
      };
    } finally {
      endBusy();
      setIsPickerOpening(false);
      setIsUploading(false);
    }
  };

  return { isUploading, isPickerOpening, pickAndUploadAvatar };
}
