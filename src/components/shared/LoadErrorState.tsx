// src/components/shared/LoadErrorState.tsx
//
// حالة فشل موحّدة لأي شاشة بتجيب داتا: رسالة واضحة + زرار إعادة محاولة.
// قبل كده الشاشات اللي بتفشل في أول تحميل كانت بتفضل على الـskeleton للأبد،
// والمستخدم مش عارف إذا كان لسه بيحمّل ولا حصلت مشكلة ولا يعمل إيه.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";

interface Props {
  /** إيه اللي فشل: «تعذر تحميل الأبطال» وهكذا. */
  message: string;
  onRetry: () => void;
  /** لو معروف إن مفيش اتصال، بنقولها صريحة بدل «تحقق من اتصالك» العامة. */
  offline?: boolean;
}

export default function LoadErrorState({ message, onRetry, offline }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.wrap}>
      <Ionicons
        name={offline ? "cloud-offline-outline" : "alert-circle-outline"}
        size={30}
        color={theme.textSecondary}
      />
      <Text style={styles.text}>
        {offline ? "لا يوجد اتصال بالإنترنت. رجّع الشبكة وحاول مرة أخرى." : message}
      </Text>
      <TouchableOpacity
        style={styles.retry}
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel="إعادة المحاولة"
      >
        {/* onPrimaryFill (#1A1408) على خلفية primary (#815820) = 2.92:1 في
            الوضع الفاتح — نص بني على بيج غامق مش مقروء. onPrimary بيقرا
            6.27:1 فاتح و10.8:1 غامق. */}
        <Ionicons name="refresh-outline" size={16} color={theme.onPrimaryFill} />
        <Text style={styles.retryText}>إعادة المحاولة</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.sm,
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.xxl,
    },
    text: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
      lineHeight: 22,
    },
    retry: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 40,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      backgroundColor: theme.primaryFill,
    },
    retryText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
  });
