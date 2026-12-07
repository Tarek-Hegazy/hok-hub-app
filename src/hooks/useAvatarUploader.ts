// src/hooks/useAvatarUploader.ts

import { useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../lib/supabaseClient";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { fetchProfile } from "../store/slices/profileSlice";

const DEFAULT_AVATAR = "https://i.postimg.cc/SNqPMc4h/Moba-Hub-Logo.png";
type UploadResult = { success: boolean; error?: string };

export function useAvatarUploader() {
  // تم تغيير اسم المتغير ليعبر عن "الرفع" فقط
  const [isUploading, setIsUploading] = useState(false);
  // ١. ✨ حالة جديدة لتتبع "فتح المعرض"
  const [isPickerOpening, setIsPickerOpening] = useState(false);

  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);

  const pickAndUploadAvatar = async (): Promise<UploadResult> => {
    if (!user || !profile)
      return { success: false, error: "المستخدم غير موجود" };

    try {
      // ٢. ✨ ابدأ لودر "فتح المعرض" فورًا
      setIsPickerOpening(true);

      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        return {
          success: false,
          error: "نحتاج إلى صلاحية الوصول لمعرض الصور.",
        };
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      // ٣. ✨ أغلق لودر "فتح المعرض" بمجرد انتهاء عملية الاختيار
      setIsPickerOpening(false);

      if (result.canceled) {
        return { success: false };
      }

      const image = result.assets[0];
      const maxSizeInBytes = 1 * 1024 * 1024; // 1 MB
      if (image.fileSize && image.fileSize > maxSizeInBytes) {
        return {
          success: false,
          error: "الرجاء اختيار صورة بحجم أقل من 1 ميجابايت.",
        };
      }

      // ٤. ✨ ابدأ لودر "الرفع" الآن
      setIsUploading(true);

      const oldAvatarUrl = profile.avatar_url;
      if (oldAvatarUrl && oldAvatarUrl !== DEFAULT_AVATAR) {
        const oldFilePath = oldAvatarUrl.split("/avatars/")[1];
        await supabase.storage.from("avatars").remove([oldFilePath]);
      }

      const fileExt = image.uri.split(".").pop();
      const newFilePath = `${user.id}/${new Date().getTime()}.${fileExt}`;
      const formData = new FormData();
      formData.append("file", {
        uri: image.uri,
        name: `photo.${fileExt}`,
        type: `image/${fileExt}`,
      } as any);

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(newFilePath, formData);
      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(newFilePath);
      if (!publicUrl) throw new Error("لم يتم العثور على رابط الصورة.");

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);
      if (updateError) throw updateError;

      await dispatch(fetchProfile({ user, lastSync: null }));

      return { success: true };
    } catch (err: any) {
      console.error("Avatar Upload Error:", err.message);
      return { success: false, error: "حدث خطأ أثناء معالجة الصورة." };
    } finally {
      // ٥. ✨ تأكد من إغلاق كل اللودرات في النهاية كإجراء وقائي
      setIsPickerOpening(false);
      setIsUploading(false);
    }
  };

  return {
    isUploading, // هذا لودر الرفع
    isPickerOpening, // ٦. ✨ قم بإرجاع الحالة الجديدة
    pickAndUploadAvatar,
  };
}
