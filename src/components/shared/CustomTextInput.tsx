// src/components/shared/CustomTextInput.tsx

import React from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
// 🔹 (عدل المسار لو مختلف)
import { ThemeColors } from "../../theme/theme";

interface CustomTextInputProps extends TextInputProps {
  label: string;
  error?: string; // 🔹 1. إضافة الـ prop
}

export default function CustomTextInput({
  label,
  error,
  ...props
}: CustomTextInputProps) {
  const { theme } = useTheme();
  // 🔹 2. نقل الستايلز جوه دالة
  const styles = createStyles(theme);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          props.multiline && styles.multiline,
          !!error && styles.errorBorder, // 🔹 3. تطبيق البوردر الأحمر
        ]}
        placeholderTextColor={theme.textSecondary}
        {...props}
      />
      {/* 🔹 4. عرض رسالة الخطأ تحت الحقل */}
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

// 🔹 (دالة الستايلز)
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
    input: {
      ...TYPOGRAPHY.body,
      backgroundColor: theme.surface,
      borderColor: theme.border, // (اللون الافتراضي)
      borderWidth: 1,
      borderRadius: 8,
      padding: 12,
      color: theme.textPrimary,
      textAlign: "right",
    },
    multiline: {
      minHeight: 120,
      textAlignVertical: "top",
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
