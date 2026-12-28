// src/components/shared/PartnerDisclaimer.tsx
//
// سطر توضيحي ثابت فوق شاشات عروض الشركاء وكارت العرض: التطبيق مش وسيط ومفيش
// دفع جواه. ده مطلوب لسياسة المتجر وللمستخدم — قبل كده كان التوضيح في آخر
// شاشة المتجر بس، واللي بيدخل على «عروض شركاء» مباشرة كان ممكن يفهم إن الشراء
// جوه التطبيق.

import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";

interface Props {
  /** نسخة مصغّرة لكارت العرض جوه الشبكة. */
  compact?: boolean;
}

export default function PartnerDisclaimer({ compact }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <Ionicons
        name="information-circle-outline"
        size={compact ? 11 : 14}
        color={theme.textSecondary}
      />
      <Text
        numberOfLines={compact ? 1 : undefined}
        style={[styles.text, compact && styles.textCompact]}
      >
        {compact
          ? "الاتفاق على واتساب"
          : "التطبيق ليس وسيطًا ولا يتم فيه أي دفع — يتم الاتفاق مع صاحب العرض على واتساب خارج التطبيق"}
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.md,
      backgroundColor: theme.card,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 8,
      marginHorizontal: SPACING.md,
      marginTop: SPACING.sm,
    },
    wrapCompact: {
      borderWidth: 0,
      backgroundColor: "transparent",
      marginHorizontal: 0,
      marginTop: 2,
      paddingHorizontal: 0,
      paddingVertical: 0,
      gap: 3,
    },
    text: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    textCompact: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      lineHeight: 13,
      flex: 1,
      textAlign: "right",
    },
  });
