import React, { useMemo } from "react";
import { Text, StyleSheet, TouchableOpacity, View } from "react-native";
import RoleIcon from "./RoleIcon";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { Emblem } from "../../store/slices/emblemsSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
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
      <RoleIcon name={localizedText(emblem.name, "")} style={styles.icon} />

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
      paddingTop: SPACING.sm,
      paddingBottom: SPACING.sm,
      paddingHorizontal: SPACING.xs,
      marginBottom: SPACING.xs,
      borderRadius: RADIUS.card,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },

    icon: {
      width: 36,
      height: 36,

      borderRadius: RADIUS.pill,

      marginBottom: SPACING.xs,
    },

    iconBadge: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.badgeBackground,
      borderWidth: 1,
      borderColor: theme.primary,
    },

    name: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      textAlign: "center",

      fontFamily: APP_FONT.bold,

      lineHeight: 16,
      minHeight: 16,
      alignSelf: "stretch",
      writingDirection: "rtl",
    },
  });
