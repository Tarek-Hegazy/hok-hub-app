// src/components/shared/ConfirmationModal.tsx

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  visible: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
  /** Destructive confirms (delete, remove) read red instead of gold. */
  destructive?: boolean;
  children?: React.ReactNode; // ✨ 1. إضافة children لاستقبال محتوى مخصص
}

export default function ConfirmationModal({
  visible,
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = "تأكيد",
  cancelText = "إلغاء",
  destructive = false,
  children, // ✨ 2. استقبال children هنا
}: Props) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(theme, width);

  return (
    <ToastAwareModal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent={true}
    >
      <View style={styles.centeredView}>
        <View style={styles.modalView}>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalText}>{message}</Text>

          {/* ✨ 3. عرض المحتوى المخصص (صورة واسم المستخدم) هنا */}
          {children}

          <View style={styles.buttonsRow}>
            <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={styles.cancelButtonText}
              >
                {cancelText}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, destructive && styles.confirmButtonDestructive]}
              onPress={onConfirm}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={[
                  styles.confirmButtonText,
                  destructive && styles.confirmButtonTextDestructive,
                ]}
              >
                {confirmText}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors, screenWidth: number) => {
  const isNarrow = screenWidth < 360;
  return StyleSheet.create({
    centeredView: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.backdrop,
    },
    modalView: {
      width: Math.min(screenWidth - 32, 440),
      backgroundColor: theme.background,
      maxWidth: "100%",
      borderRadius: RADIUS.card,
      padding: 15,
      alignItems: "center",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    modalTitle: {
      ...TYPOGRAPHY.modalTitle,
      color: theme.textPrimary,
      marginBottom: 10,
      textAlign: "center",
    },
    modalText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      marginBottom: 10,
      textAlign: "center",
    },
    buttonsRow: {
      width: "100%",
      flexDirection: isNarrow ? "column" : "row-reverse",
      gap: 10,
    },
    confirmButton: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      borderRadius: RADIUS.sm,
      paddingHorizontal: 8,
      paddingVertical: 8,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    confirmButtonText: {
      ...TYPOGRAPHY.button,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
      textAlign: "center",
      writingDirection: "rtl",
      fontSize: 13,
    },
    confirmButtonDestructive: {
      backgroundColor: theme.primarySoft,
      borderWidth: BORDER.hairline,
      borderColor: theme.error,
    },
    confirmButtonTextDestructive: {
      color: theme.error,
    },
    cancelButton: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      borderRadius: RADIUS.sm,
      paddingHorizontal: 8,
      paddingVertical: 8,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    cancelButtonText: {
      ...TYPOGRAPHY.button,
      color: theme.textPrimary,
      textAlign: "center",
      writingDirection: "rtl",
      fontSize: 13,
    },
  });
};
