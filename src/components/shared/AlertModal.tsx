// src/components/shared/AlertModal.tsx

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, useWindowDimensions } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context"; //
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { RADIUS, BORDER } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";

// شعار التطبيق الذي سيظهر في المودال
const appLogo = require("../../assets/images/MobaLogo.png");

interface AlertModalProps {
  visible: boolean;
  title: string;
  message: string;
  onClose: () => void;
  /**
   * لو اتبعتت، المودال بيبقى تأكيد بزرارين (إلغاء + تأكيد).
   * لو ما اتبعتتش، بيفضل تنبيه بزرار واحد زي الأول.
   */
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  /** أزرار الحذف/الإزالة بتتقرا بالأحمر بدل الدهبي. */
  destructive?: boolean;
}

export default function AlertModal({
  visible,
  title,
  message,
  onClose,
  onConfirm,
  confirmText,
  cancelText,
  destructive = false,
}: AlertModalProps) {
  const { theme, mode } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(theme, mode, width);

  return (
    <ToastAwareModal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={true} // ✨✨✨ أضف هذه الخاصية فقط ✨✨✨
    >
      <SafeAreaView style={styles.centeredView}>
        {/* ٢. العودة إلى View بسيط للمودال */}
        <View style={styles.modalView}>
          {/* ٣. إعادة الشعار ليكون عنصرًا داخليًا */}
          <Image source={appLogo} style={styles.logo} />

          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalText}>{message}</Text>

          {onConfirm ? (
            <View style={styles.buttonsRow}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={styles.cancelButtonText}
                >
                  {cancelText ?? "إلغاء"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  destructive && styles.confirmButtonDestructive,
                ]}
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
                  {confirmText ?? "تأكيد"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.button} onPress={onClose}>
              <Text style={styles.buttonText}>{confirmText ?? "حسنًا"}</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    </ToastAwareModal>
  );
}

const createStyles = (
  theme: ThemeColors,
  mode: "light" | "dark",
  screenWidth: number,
) => {
  const isNarrow = screenWidth < 360;
  return StyleSheet.create({
    centeredView: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.backdrop,
    },
    // ٤. تعديل ستايل المودال ليكون أبسط
    modalView: {
      width: "75%",
      backgroundColor: theme.background, // لون خلفية صلب
      borderRadius: RADIUS.card,
      padding: 15,
      alignItems: "center",
      ...getSchemeShadows(mode).modal,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    logo: {
      width: 60,
      height: 60,
      marginBottom: 15,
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
      marginBottom: 25,
      textAlign: "center",
    },
    button: {
      alignSelf: "stretch", // لجعل الزر يمتد بعرض المودال
      borderRadius: RADIUS.sm,
      paddingVertical: 12,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
    },
    buttonText: {
      ...TYPOGRAPHY.h4,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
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
