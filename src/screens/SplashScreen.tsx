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
      {/* تنبيه مسبق: الصور بتتنزّل في الخلفية بعد الدخول، مش دلوقتي. */}
      <Text style={styles.notice}>
        التطبيق بيفتح بالأساسيات بس. صور الأبطال والمعدات والأركان والتعويذات
        بتتنزّل في الخلفية بعد الدخول، والتطبيق شغال عادي أثناءها.
      </Text>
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
    // سطر التحميل يفضل أوضح من جملة الذكر، فبيبقى أكبر واحد بالخط العريض.
    text: { ...TYPOGRAPHY.body, fontSize: 16, color: theme.textSecondary, marginTop: 12 },
    notice: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: 13,
      lineHeight: 20,
      color: theme.textMuted,
      marginTop: 10,
      maxWidth: 300,
      textAlign: "center",
      writingDirection: "rtl",
    },
    dhikr: {
      ...TYPOGRAPHY.bodySmall,
      // كانت ~11.5 وطلعت صغيرة على الشاشة؛ 15 مع الحفاظ على الترتيب.
      fontSize: 15,
      lineHeight: 22,
      color: theme.primary,
      marginTop: 10,
      opacity: 0.92,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });
