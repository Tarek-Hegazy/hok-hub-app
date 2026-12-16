// src/components/shared/AlertModal.tsx

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context"; //
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";

// شعار التطبيق الذي سيظهر في المودال
const appLogo = require("../../assets/images/MobaLogo.png");

interface AlertModalProps {
  visible: boolean;
  title: string;
  message: string;
  onClose: () => void;
}

export default function AlertModal({
  visible,
  title,
  message,
  onClose,
}: AlertModalProps) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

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

          <TouchableOpacity style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>حسنًا</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    centeredView: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0, 0, 0, 0.7)", // يمكن زيادة التعتيم هنا
    },
    // ٤. تعديل ستايل المودال ليكون أبسط
    modalView: {
      width: "75%",
      backgroundColor: theme.background, // لون خلفية صلب
      borderRadius: 8,
      padding: 15,
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: {
        width: 0,
        height: 4,
      },
      shadowOpacity: 0.3,
      shadowRadius: 5,
      elevation: 10,
      borderWidth: 1, // إضافة حد
      borderColor: theme.border, // لون الحد من الثيم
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
      borderRadius: 4,
      paddingVertical: 12,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
    },
    buttonText: {
      ...TYPOGRAPHY.h4,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
  });
