// src/components/home/GuideRow.tsx
//
// باب «دليل اللاعب» في الرئيسية: صف عريض لوحده تحت صف الأدوات، بنفس شكل صفوف
// شاشة الحساب (خلفية الكارت + هايرلاين ذهبي + أيقونة يمين + سهم شمال) — مش
// تايل صغير وسط الأدوات.

import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS } from "../../theme/layout";

interface Props {
  onPress: () => void;
}

export default function GuideRow({ onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <TouchableOpacity
      style={styles.row}
      activeOpacity={0.9}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="دليل اللاعب"
    >
      <View style={styles.icon}>
        <Ionicons name="book-outline" size={17} color={theme.primary} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>دليل اللاعب</Text>
        <Text style={styles.subtitle}>الأهداف الكبيرة، وخطة المباراة، وأبطال تبدأ بهم</Text>
      </View>
      <Ionicons name="chevron-back" size={15} color={theme.primary} />
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    row: {
      marginTop: 10,
      minHeight: 54,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    icon: {
      width: 34,
      height: 34,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
    },
    text: { flex: 1, alignItems: "flex-end" },
    title: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.section,
      lineHeight: 26,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    subtitle: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 17,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
  });
