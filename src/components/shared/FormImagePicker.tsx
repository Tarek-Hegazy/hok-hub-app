// src/components/shared/FormImagePicker.tsx

import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Image } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../../context/ThemeContext";
import { useImageConfirm } from "./ImageConfirmProvider";
import { TYPOGRAPHY } from "../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
// 🔹 (عدل المسار لو مختلف)
import { ThemeColors } from "../../theme/theme";
import { RADIUS } from "../../theme/layout";
import Toast from "react-native-toast-message"; // 🔹 (هنا الإضافة اللي كانت ناقصة)
import { showAppAlert } from "../../lib/appAlert";

interface FormImagePickerProps {
  label: string;
  initialUrl: string | null;
  onImageSelected: (uri: string | null) => void;
  error?: string; // 🔹 1. إضافة الـ prop
  onPickerOpen: () => void;
  onPickerClose: () => void;
}

export default function FormImagePicker({
  label,
  initialUrl,
  onImageSelected,
  error, // 🔹 2. استقبل دي
  onPickerOpen, // 🔹 2. (استقبال)
  onPickerClose, // 🔹 2. (استقبال)
}: FormImagePickerProps) {
  const { theme } = useTheme();
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(initialUrl);
  // 🔹 3. نقل الستايلز جوه دالة
  const styles = createStyles(theme);

  useEffect(() => {
    setSelectedImageUri(initialUrl);
  }, [initialUrl]);

  // --- 🔹 (الدالة كاملة) 🔹 ---
  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      showAppAlert("مطلوب إذن", "نحتاج للوصول إلى صورك لرفع الصورة.");
      return false;
    }
    return true;
  };
  // --- -------------------- ---

  // --- 🔹 (الدالة كاملة) 🔹 ---
  const confirmImage = useImageConfirm();
  const pickImage = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    onPickerOpen(); // (بلغ الشاشة الرئيسية إننا بنفتح)

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        const uri = result.assets[0].uri;
        if (!(await confirmImage(uri, "صورة المعرض"))) return;
        setSelectedImageUri(uri);
        onImageSelected(uri);
      }
    } catch {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: "لم نتمكن من فتح المعرض",
      });
    } finally {
      onPickerClose(); // (بلغ الشاشة الرئيسية إننا خلصنا، سواء نجح أو كنسل)
    }
  };
  // --- -------------------- ---

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[
          styles.imagePreviewContainer,
          !!error && styles.errorBorder, // 🔹 4. تطبيق البوردر
        ]}
        onPress={pickImage}
        accessibilityRole="button"
        accessibilityLabel="اختيار صورة"
      >
        {selectedImageUri ? (
          <Image
            source={{ uri: selectedImageUri }}
            resizeMode="contain"
            style={styles.imagePreview}
          />
        ) : (
          <Ionicons
            name="camera-outline"
            size={40}
            color={theme.textSecondary}
            style={styles.placeholderIcon}
          />
        )}
      </TouchableOpacity>
      {/* 🔹 5. عرض رسالة الخطأ */}
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

// 🔹 6. دالة الستايلز
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginBottom: 16,
    },
    label: {
      ...TYPOGRAPHY.h4,
      color: theme.textPrimary,
      marginBottom: 8,
      textAlign: "right",
    },
    imagePreviewContainer: {
      width: 120,
      height: 120,
      borderRadius: RADIUS.chip,
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      justifyContent: "center",
      alignItems: "center",
      alignSelf: "flex-end",
      overflow: "hidden",
    },
    imagePreview: {
      width: "100%",
      height: "100%",
      borderRadius: RADIUS.chip,
    },
    placeholderIcon: {
      opacity: 0.5,
    },
    // (ستايل البوردر الأحمر)
    errorBorder: {
      borderColor: theme.error,
      borderWidth: 1.5,
    },
    // (ستايل رسالة الخطأ)
    errorText: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      textAlign: "right",
      marginTop: 4,
    },
  });
