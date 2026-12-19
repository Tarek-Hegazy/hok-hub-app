// src/components/shared/MultiImagePicker.tsx

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  FlatList, // 🔹 (لازم دي)
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
// 🔹 (عدل المسار لو مختلف)
import { ThemeColors } from "../../theme/theme";
import Toast from "react-native-toast-message"; // 🔹 (هنا الإضافة اللي كانت ناقصة)
import { showAppAlert } from "../../lib/appAlert";
import { useImageConfirm } from "./ImageConfirmProvider";
interface MultiImagePickerProps {
  initialUrls: string[];
  onImagesChanged: (urls: string[]) => void;
  error?: string; // 🔹 1. إضافة الـ prop
  onPickerOpen: () => void;
  onPickerClose: () => void;
}

const MAX_IMAGES = 3;

export default function MultiImagePicker({
  initialUrls,
  onImagesChanged,
  error, // 🔹 2. استقبل دي
  onPickerOpen, // 🔹 2. (استقبال)
  onPickerClose, // 🔹 2. (استقبال)
}: MultiImagePickerProps) {
  const { theme } = useTheme();
  // 🔹 3. نقل الستايلز جوه دالة
  const styles = createStyles(theme);
  const [imageUris, setImageUris] = useState<string[]>(initialUrls);

  useEffect(() => {
    setImageUris(initialUrls);
  }, [initialUrls]);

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
    if (imageUris.length >= MAX_IMAGES) {
      showAppAlert("حد أقصى", `لا يمكن إضافة أكثر من ${MAX_IMAGES} صور.`);
      return;
    }

    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    onPickerOpen(); // (بلغ الشاشة الرئيسية إننا بنفتح)

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled) {
        const uri = result.assets[0].uri;
        if (!(await confirmImage(uri))) return;
        const newUris = [...imageUris, uri];
        setImageUris(newUris);
        onImagesChanged(newUris);
      }
    } catch {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: "لم نتمكن من فتح المعرض",
      });
    } finally {
      onPickerClose(); // (بلغ الشاشة الرئيسية إننا خلصنا)
    }
  };
  // --- -------------------- ---
  // --- -------------------- ---

  // --- 🔹 (الدالة كاملة) 🔹 ---
  const removeImage = (indexToRemove: number) => {
    const newUris = imageUris.filter((_, index) => index !== indexToRemove);
    setImageUris(newUris);
    onImagesChanged(newUris);
  };
  // --- -------------------- ---
  return (
    <View style={styles.wrapper}>
      <FlatList
        horizontal
        data={[...imageUris, "ADD_BUTTON"]}
        keyExtractor={(item, index) => item + index}
        renderItem={({ item, index }) => {
          if (item === "ADD_BUTTON") {
            if (imageUris.length >= MAX_IMAGES) {
              return null;
            }
            return (
              <TouchableOpacity
                style={[
                  styles.imageCard,
                  // 🔹 4. تطبيق البوردر الأحمر على زرار الإضافة
                  !!error && imageUris.length === 0 && styles.errorBorder,
                ]}
                onPress={pickImage}
                accessibilityRole="button"
                accessibilityLabel="إضافة صورة"
              >
                <Ionicons
                  name="camera-outline"
                  size={40}
                  color={theme.textSecondary}
                  style={styles.placeholderIcon}
                />
              </TouchableOpacity>
            );
          }
          return (
            <View style={styles.imageCard}>
              <Image source={{ uri: item }} style={styles.imagePreview} />
              <TouchableOpacity style={styles.removeButton} onPress={() => removeImage(index)}>
                <Ionicons name="close-circle" size={24} color={theme.error} />
              </TouchableOpacity>
            </View>
          );
        }}
      />
      {/* 🔹 5. عرض رسالة الخطأ */}
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

// 🔹 6. دالة الستايلز
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrapper: {
      marginBottom: 16,
    },
    imageCard: {
      width: 110,
      height: 110,
      borderRadius: 8,
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 10,
      overflow: "hidden",
    },
    imagePreview: {
      width: "100%",
      height: "100%",
    },
    placeholderIcon: {
      opacity: 0.5,
    },
    removeButton: {
      position: "absolute",
      top: 5,
      right: 5,
      backgroundColor: "rgba(255,255,255,0.7)",
      borderRadius: 12,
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
