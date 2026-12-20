import React, { ComponentProps, useMemo } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast, { BaseToastProps } from "react-native-toast-message";

import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { SPACING, RADIUS, ICON_SIZE } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";
import { ThemeColors } from "../../theme/theme";

interface ToastCardProps extends BaseToastProps {
  type: "success" | "error" | "info";
}

export const ToastCard = (props: ToastCardProps) => {
  const { theme, mode } = useTheme();

  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  const { type, text1, text2 } = props;

  const config = {
    success: {
      icon: "checkmark-circle",
      color: theme.success,
    },
    error: {
      icon: "close-circle",
      color: theme.error,
    },
    info: {
      icon: "information-circle",
      color: theme.primary,
    },
  };

  const { icon, color } = config[type];

  return (
    <View pointerEvents="box-none" style={[styles.card, { borderColor: color }]}>
      {/* الأيقونة بقت زرار إغلاق حقيقي: قبل كده كانت شكل بس، فالتوست كان
          بيقعد لحد ما الوقت يخلص مهما ضغطت عليه. */}
      <Pressable
        onPress={() => Toast.hide()}
        accessibilityRole="button"
        accessibilityLabel="إغلاق"
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={styles.icon}
      >
        <Ionicons
          name={icon as ComponentProps<typeof Ionicons>["name"]}
          size={ICON_SIZE.lg}
          color={color}
        />
      </Pressable>

      <View style={styles.textContainer}>
        <Text numberOfLines={1} style={styles.title}>
          {text1}
        </Text>

        {!!text2 && (
          <Text numberOfLines={2} style={styles.message}>
            {text2}
          </Text>
        )}
      </View>
    </View>
  );
};

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    card: {
      width: "92%",

      backgroundColor: theme.surfaceElevated,

      borderRadius: RADIUS.lg,

      paddingVertical: SPACING.md,
      paddingHorizontal: SPACING.lg,

      marginHorizontal: "4%",
      marginTop: SPACING.md,

      // row (مش row-reverse): أول عنصر (زرار الإغلاق X) على الشمال والنص على
      // اليمين — كان معكوس.
      flexDirection: "row",
      alignItems: "center",

      // الشريط اللوني على اليمين مع النص (كان borderLeftWidth = على الشمال).
      borderRightWidth: 4,

      ...getSchemeShadows(mode).card,
      zIndex: 999999,
      elevation: 999999,
    },

    icon: {
      marginHorizontal: SPACING.sm,
    },

    textContainer: {
      flex: 1,
      // النص يبدأ من اليمين جوه الصندوق.
      alignItems: "flex-end",
    },

    title: {
      ...TYPOGRAPHY.h4,

      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },

    message: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      marginTop: SPACING.xs,

      lineHeight: 18,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
