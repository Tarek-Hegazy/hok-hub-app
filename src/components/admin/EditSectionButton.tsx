// src/components/admin/EditSectionButton.tsx
//
// زرار «تعديل» صغير على أي قسم في التطبيق. الكومبوننت نفسه مش بيسأل عن
// الصلاحية — اللي بيرسمه هو اللي بيسأل بـ useHasPermission ويرسمه لو مسموح،
// عشان مفيش زرار بيتحرس مرتين.

import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";

interface Props {
  onPress: () => void;
  label?: string;
  /** أيقونة بديلة لو القسم محتاج شكل مختلف. */
  icon?: keyof typeof Ionicons.glyphMap;
}

export default function EditSectionButton({
  onPress,
  label = "تعديل",
  icon = "create-outline",
}: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
    >
      <Ionicons name={icon} size={13} color={theme.primary} />
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    button: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.sm + 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    text: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11.5,
      color: theme.primary,
      writingDirection: "rtl",
    },
  });
