import { useState } from "react";
import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../lib/supabaseClient";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { fetchProfile, setProfileAvatarUrl } from "../store/slices/profileSlice";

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
    return pathname.slice(markerIndex + marker.length).split("/").map(decodeURIComponent).join("/") || null;
  } catch {
    return null;
  }
}

export function useAvatarUploader() {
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
        if (!permission.granted) return { success: false, error: "يرجى السماح بالوصول إلى معرض الصور لتغيير الصورة." };
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (result.canceled) return { success: false };
      const image = result.assets?.[0];
      if (!image?.uri) return { success: false, error: "لم يتمكن التطبيق من قراءة الصورة المحددة." };
      if (image.fileSize && image.fileSize > 5 * 1024 * 1024) {
        return { success: false, error: "اختر صورة حجمها أقل من 5 ميجابايت." };
      }

      setIsPickerOpening(false);
      setIsUploading(true);
      const fileExtension = (value?: string | null) => value?.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
      const extension = fileExtension(image.fileName)
        || image.mimeType?.split("/").pop()?.toLowerCase()
        || fileExtension(image.uri.split(/[?#]/)[0])
        || "jpg";
      const normalizedExtension = extension === "jpeg" ? "jpg" : extension;
      const contentType = image.mimeType || (normalizedExtension === "jpg" ? "image/jpeg" : `image/${normalizedExtension}`);
      const filePath = `${user.id}/${Date.now()}.${normalizedExtension}`;
      const webFile = (image as ImagePicker.ImagePickerAsset & { file?: Blob }).file;
      const response = webFile ? null : await fetch(image.uri);
      if (response && !response.ok) throw new Error(`تعذر قراءة الصورة المحددة (HTTP ${response.status}).`);
      const imageBytes = webFile ? await webFile.arrayBuffer() : await response!.arrayBuffer();
      if (!imageBytes.byteLength) throw new Error("ملف الصورة المحددة فارغ أو غير قابل للقراءة.");

      const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, imageBytes, {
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
      if (!updatedProfile?.avatar_url) throw new Error("لم يتم تأكيد تحديث الصورة في الملف الشخصي.");

      dispatch(setProfileAvatarUrl(updatedProfile.avatar_url));
      const oldPath = getAvatarStoragePath(profile.avatar_url);
      if (oldPath && oldPath !== filePath) {
        try {
          const { error: removeError } = await supabase.storage.from("avatars").remove([oldPath]);
          if (removeError) console.warn("Old avatar cleanup failed:", removeError.message);
        } catch (removeError) {
          console.warn("Old avatar cleanup failed:", errorMessage(removeError));
        }
      }

      const refresh = await dispatch(fetchProfile({ user, lastSync: null }));
      if (fetchProfile.rejected.match(refresh)) {
        console.warn("Avatar was saved, but refreshing profile data failed:", refresh.error.message);
      }
      return { success: true };
    } catch (error) {
      if (uploadedPath) {
        try {
          const { error: cleanupError } = await supabase.storage.from("avatars").remove([uploadedPath]);
          if (cleanupError) console.warn("Failed to clean up incomplete avatar upload:", cleanupError.message);
        } catch (cleanupError) {
          console.warn("Failed to clean up incomplete avatar upload:", errorMessage(cleanupError));
        }
      }
      const message = errorMessage(error);
      console.error("Avatar update failed:", message);
      return { success: false, error: message.startsWith("تعذر") || message.startsWith("لم ") ? message : `تعذر تحديث الصورة الشخصية: ${message}` };
    } finally {
      setIsPickerOpening(false);
      setIsUploading(false);
    }
  };

  return { isUploading, isPickerOpening, pickAndUploadAvatar };
}
