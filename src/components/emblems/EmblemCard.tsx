import React, { useMemo } from "react";
import { Text, StyleSheet, TouchableOpacity } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { Emblem } from "../../store/slices/emblemsSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { RADIUS, SPACING } from "../../theme/layout";
import { SHADOWS } from "../../theme/shadows";
import { localizedText } from "../heroes/heroData";

interface Props {
  emblem: Emblem;
  onPress: () => void;
}

export default function EmblemCard({ emblem, onPress }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.container}
      onPress={onPress}
    >
      <ImageWithFallback uri={emblem.role_icon} style={styles.icon} />

      <Text style={styles.name} numberOfLines={2}>
        {localizedText(emblem.name, "ميزة")}
      </Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      width: "32%",

      alignItems: "center",

      paddingVertical: 8,
      paddingHorizontal: 4,

      marginBottom: 10,

      borderRadius: 14,

      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,
    },

    icon: {
      width: 52,
      height: 52,

      borderRadius: RADIUS.pill,

      marginBottom: 6,
    },

    name: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      textAlign: "center",

      fontFamily: APP_FONT.bold,

      lineHeight: 18,
      writingDirection: "rtl",

      // minHeight: 28,
    },
  });
