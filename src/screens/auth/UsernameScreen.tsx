// src/screens/Onboarding/UsernameScreen.tsx

import React, { useState, useMemo, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { useImageConfirm } from "../../components/shared/ImageConfirmProvider";
import { ThemeColors } from "../../theme/theme";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { supabase } from "../../lib/supabaseClient";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import { useNavigation } from "@react-navigation/native";
import { OnboardingNavigationProp } from "../../navigation/types";
import { setUsername, setAvatarUrl } from "../../store/slices/onboardingSlice";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";

import Toast from "react-native-toast-message";
import AppLoader from "../../components/shared/AppLoader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import {
  USERNAME_ALLOWED_PATTERN,
  USERNAME_MAX_LENGTH,
  sanitizeUsernameInput,
} from "../../utils/username";
import { uploadImageAnywhere } from "../../lib/storage";
import { ensureMediaPermission } from "../../lib/mediaPermission";
import { showAppAlert } from "../../lib/appAlert";

export default function UsernameScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<OnboardingNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();

  const user = useSelector((state: RootState) => state.auth.session?.user);
  const { username: reduxUsername, avatarUrl } = useSelector(
    (state: RootState) => state.onboarding,
  );

  const [localUsername, setLocalUsername] = useState(reduxUsername);
  const [validationError, setValidationError] = useState<string | null>(null);
  // المسح بالكامل مسموح: أول ما المستخدم يمس حرف بنفسه مفيش أي إعادة تعبئة
  // تلقائية بعد كده، والاسم الأولي بيتحسب مرة واحدة بس وقت فتح الشاشة.
  const touchedUsername = useRef(false);
  const seededInitialUsername = useRef(false);

  const [loading, setLoading] = useState(false);
  const [isPickerOpening, setIsPickerOpening] = useState(false);

  const confirmImage = useImageConfirm();
  const handlePickImage = async () => {
    // 1. طلب صلاحية
    if (!(await ensureMediaPermission())) {
      showAppAlert("صلاحية مرفوضة", "نحتاج إلى صلاحية الوصول لمعرض الصور لاختيار صورة.");
      return;
    }

    setIsPickerOpening(true);
    let result;

    try {
      // 2. فتح المعرض
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });
    } catch {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: "لم نتمكن من فتح المعرض",
      });
    } finally {
      setIsPickerOpening(false);
    }

    if (!result || result.canceled || !user) {
      return;
    }

    const image = result.assets[0];
    if (!(await confirmImage(image.uri, "صورة البروفايل"))) return;
    const maxSizeInBytes = 1 * 1024 * 1024; // 1 MB

    if (image.fileSize && image.fileSize > maxSizeInBytes) {
      Toast.show({
        type: "error",
        text1: "حجم الصورة كبير جدًا",
        text2: "الرجاء اختيار صورة بحجم أقل من 1 ميجابايت.",
      });
      return;
    }

    setLoading(true);

    try {
      // --- حذف الصورة القديمة ---
      const oldAvatarUrl = avatarUrl;
      if (oldAvatarUrl) {
        try {
          const oldFilePath = oldAvatarUrl.split("/avatars/")[1];
          if (oldFilePath?.startsWith(`${user.id}/`))
            await supabase.storage.from("avatars").remove([oldFilePath]);
        } catch {}
      }

      // --- رفع الصورة الجديدة ---
      const allowedImageTypes: Record<string, string> = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
        heic: "image/heic",
      };
      if (
        image.mimeType &&
        !Object.values(allowedImageTypes).includes(image.mimeType.toLowerCase())
      ) {
        throw new Error("نوع ملف الصورة غير مدعوم.");
      }

      const publicUrl = await uploadImageAnywhere("avatars", image.uri, user.id);

      if (!publicUrl) throw new Error("لم يتم العثور على رابط الصورة العام.");

      dispatch(setAvatarUrl(publicUrl));
    } catch {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: "حدث خطأ أثناء معالجة الصورة.",
      });
    } finally {
      setLoading(false);
    }
  };

  // الاسم الأولي من إيميل جوجل بيتحسب مرة واحدة وقت فتح الشاشة.
  // قبل كده كان الـeffect بيرجّع الاسم كل ما الحقل يبقى فاضي، فالمستخدم مكنش
  // يقدر يمسح الاسم: أول ما يمسح آخر حرف الاسم كان بيرجع لوحده (شكوى المتابع،
  // 27 ديسمبر). دلوقتي المسح مسموح والتحقق بيحصل عند «التالي» بس.
  useEffect(() => {
    if (seededInitialUsername.current) return;
    if (reduxUsername.trim()) {
      seededInitialUsername.current = true;
      return;
    }
    const email = user?.email;
    // لسه الجلسة مش جاهزة: بنستنى من غير ما نعلّم إننا عبّينا.
    if (!email) return;
    seededInitialUsername.current = true;
    if (touchedUsername.current) return;
    setLocalUsername(
      (current) =>
        current || sanitizeUsernameInput(email.split("@")[0]).slice(0, USERNAME_MAX_LENGTH),
    );
  }, [reduxUsername, user?.email]);

  const handleUsernameChange = (text: string) => {
    touchedUsername.current = true;
    const sanitizedText = sanitizeUsernameInput(text);
    if (sanitizedText.length > USERNAME_MAX_LENGTH) {
      setLocalUsername(sanitizedText.slice(0, USERNAME_MAX_LENGTH));
      setValidationError(`الحد الأقصى ${USERNAME_MAX_LENGTH} حرف`);
    } else {
      setLocalUsername(sanitizedText);
      if (validationError) setValidationError(null);
    }
  };

  // زرار الإكس: يمسح الاسم بالكامل والحقل يفضل فاضي (مفيش رجوع تلقائي).
  const clearUsername = () => {
    touchedUsername.current = true;
    setLocalUsername("");
    setValidationError(null);
  };

  const handleNext = async () => {
    const cleanedUsername = localUsername.trim();

    if (!user) {
      // ممنوع السكوت: لو الجلسة مش جاهزة بنقول للمستخدم بدل ما الزرار يبان ميت.
      setValidationError("الجلسة غير جاهزة. أغلق التطبيق وافتحه مرة أخرى وحاول.");
      return;
    }

    if (!cleanedUsername) {
      setValidationError("اكتب اسم المستخدم الأول، وبعدين دوس التالي.");
      return;
    }
    if (cleanedUsername.length < 3) {
      setValidationError("اسم المستخدم يجب أن يكون 3 أحرف على الأقل.");
      return;
    }
    if (!USERNAME_ALLOWED_PATTERN.test(cleanedUsername)) {
      setValidationError("الاسم بيقبل حروف عربي وإنجليزي وأرقام و _ ومسافة بس.");
      return;
    }

    setLoading(true);
    setValidationError(null);

    try {
      // الاسم الأولي بيتحفظ من السيرفر: التحقق من التكرار وبداية عدّاد الـ14 يوم
      // كلهم جوه set_initial_username، عشان محدش يتخطى القيد بتحديث مباشر.
      const { error: rpcError } = await supabase.rpc("set_initial_username", {
        p_username: cleanedUsername,
      });

      if (rpcError) {
        const message = String(rpcError.message ?? "");
        if (message.includes("USERNAME_TAKEN")) {
          setLoading(false);
          setValidationError("اسم المستخدم موجود بالفعل، اختر اسمًا آخر.");
          return;
        }
        if (message.includes("USERNAME_INVALID")) {
          setLoading(false);
          // لو الاسم أطول من الحد اللي السيرفر بيقبله، بنقولها بصراحة بدل رسالة
          // عامة عن الحروف المسموحة (الحد في الداتابيز بيزيد بـmigration).
          setValidationError(
            cleanedUsername.length > 14
              ? "الاسم ده طويل، قصّره لـ14 حرف وجرب تاني."
              : `الاسم لازم يكون 3 إلى ${USERNAME_MAX_LENGTH} حرفًا: حروف عربية أو إنجليزية أو أرقام أو _ ومسافة.`,
          );
          return;
        }
        if (message.includes("USERNAME_LOCKED")) {
          setLoading(false);
          setValidationError(
            "تقدر تحدد اسمك مرة واحدة من هنا. لو محتاج تغيّره، غيّره من شاشة الحساب.",
          );
          return;
        }
        throw rpcError;
      }

      if (avatarUrl) {
        const { error: avatarError } = await supabase
          .from("profiles")
          .update({ avatar_url: avatarUrl })
          .eq("id", user.id);
        if (avatarError) throw avatarError;
      }

      dispatch(setUsername(cleanedUsername));

      setLoading(false);
      navigation.navigate("PersonalQuestions");
    } catch (err) {
      setLoading(false);
      const message = (err as { message?: string })?.message ?? "";
      setValidationError(
        message ? `تعذر حفظ الاسم: ${message.slice(0, 80)}` : "حدث خطأ أثناء تحديث البيانات.",
      );
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: "حدث خطأ أثناء تحديث البيانات.",
      });
    }
  };

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      <View style={styles.container}>
        <Text style={styles.title}>أوشكت على الانتهاء!</Text>
        <Text style={styles.subtitle}>اختر اسم مستخدم وصورة شخصية فريدة.</Text>

        <TouchableOpacity
          style={styles.avatarContainer}
          onPress={handlePickImage}
          disabled={loading || isPickerOpening}
          accessibilityRole="button"
          accessibilityLabel="اختيار صورة شخصية"
        >
          <ImageWithFallback uri={avatarUrl} style={styles.avatar} contentFit="cover" />
          <View style={styles.cameraIconContainer}>
            <Ionicons name="camera-outline" size={24} color={theme.onPrimaryFill} />
          </View>
        </TouchableOpacity>

        <View style={styles.inputWrap}>
          <TextInput
            style={[styles.input, validationError && styles.errorInput]}
            value={localUsername}
            onChangeText={handleUsernameChange}
            placeholder="اسم المستخدم"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={USERNAME_MAX_LENGTH}
            accessibilityLabel="اسم المستخدم"
          />
          {localUsername.length > 0 ? (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={clearUsername}
              accessibilityRole="button"
              accessibilityLabel="مسح الاسم"
              hitSlop={10}
            >
              <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
        {validationError && <Text style={styles.errorText}>{validationError}</Text>}

        <TouchableOpacity
          style={styles.button}
          onPress={handleNext}
          disabled={loading || isPickerOpening}
        >
          <Text style={styles.buttonText}>التالي</Text>
        </TouchableOpacity>
      </View>

      <AppLoader
        visible={isPickerOpening || loading}
        mode="fullscreen"
        text={isPickerOpening ? "جاري فتح المعرض..." : "جاري حفظ بياناتك..."}
      />
    </ScreenContainer>
  );
}

// الستايلات (زي ما هي بالظبط)
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
      backgroundColor: theme.background,
    },
    title: {
      ...TYPOGRAPHY.h1,
      color: theme.textPrimary,
      marginBottom: 10,
      width: "100%",
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      marginBottom: 30,
      width: "100%",
      textAlign: "right",
      writingDirection: "rtl",
    },
    avatarContainer: {
      marginBottom: 20,
      position: "relative",
      justifyContent: "center",
      alignItems: "center",
    },
    avatar: {
      width: 120,
      height: 120,
      borderRadius: 60,
      borderWidth: 2,
      borderColor: theme.border,
    },
    cameraIconContainer: {
      position: "absolute",
      bottom: 0,
      right: 0,
      backgroundColor: theme.primary,
      borderRadius: 20,
      padding: 8,
      borderWidth: 2,
      borderColor: theme.surface,
      transform: [{ translateX: 10 }, { translateY: 10 }],
    },
    inputWrap: {
      width: "100%",
      justifyContent: "center",
    },
    clearButton: {
      position: "absolute",
      left: 12,
      height: 50,
      justifyContent: "center",
    },
    input: {
      ...TYPOGRAPHY.h3,
      width: "100%",
      height: 50,
      backgroundColor: theme.surface,
      borderRadius: 4,
      paddingHorizontal: 15,
      textAlign: "center",
      color: theme.textPrimary,
      borderWidth: 1,
      borderColor: theme.border,
    },
    button: {
      width: "100%",
      height: 50,
      backgroundColor: theme.primaryFill,
      borderRadius: 4,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 20,
    },
    buttonText: {
      ...TYPOGRAPHY.h3,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
    errorInput: {
      borderColor: theme.error,
      borderWidth: 1.5,
    },
    errorText: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      alignSelf: "flex-start",
      marginTop: 5,
      marginLeft: 5,
    },
  });
