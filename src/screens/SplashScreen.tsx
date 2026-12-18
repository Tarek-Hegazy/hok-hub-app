import React, { useMemo } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";
import AppLogo from "../components/shared/AppLogo";

export default function SplashScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.container}>
      <AppLogo size={160} />
      <ActivityIndicator color={theme.primary} size="small" style={styles.spinner} />
      <Text style={styles.text}>جاري التحميل...</Text>
      {/* جملة الذكر تحت سطر التحميل، بألوان الثيم في الوضعين. */}
      <Text style={styles.dhikr}>لا تنسى ذكر الله ❤️</Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.background },
    logo: { width: 160, height: 160, resizeMode: "contain", borderRadius: 80 },
    spinner: { marginTop: 24 },
    text: { ...TYPOGRAPHY.body, color: theme.textSecondary, marginTop: 12 },
    dhikr: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.primary,
      marginTop: 10,
      opacity: 0.92,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });
