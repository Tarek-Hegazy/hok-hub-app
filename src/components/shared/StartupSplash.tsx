import React, { useMemo } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import AppLogo from "./AppLogo";

/**
 * شاشة الافتتاح الوحيدة: اللوجو + سبينر + سطر التحميل + جملة الذكر، بألوان
 * الثيم (بيج في اللايت، غامق في الدارك). كل بوابات التشغيل (الخطوط، استرجاع
 * التخزين، قراءة وضع الثيم، فحص الجلسة) بتعرض الشاشة دي — مش شاشة سودة فاضية
 * ولا سبينر على خلفية غامقة.
 */
export default function StartupSplash() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.container}>
      <AppLogo size={160} />
      <ActivityIndicator color={theme.primary} size="small" style={styles.spinner} />
      <Text style={styles.text}>جاري التحميل...</Text>
      <Text style={styles.dhikr}>لا تنسى ذكر الله ❤️</Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.background,
    },
    spinner: { marginTop: 24 },
    text: { ...TYPOGRAPHY.body, fontSize: 16, color: theme.textSecondary, marginTop: 12 },
    dhikr: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: 15,
      lineHeight: 22,
      color: theme.primary,
      marginTop: 10,
      opacity: 0.92,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });
