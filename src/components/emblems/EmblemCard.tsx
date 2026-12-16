import React, { useMemo } from "react";
import { Text, StyleSheet, TouchableOpacity, View } from "react-native";
import RoleIcon from "./RoleIcon";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { Emblem } from "../../store/slices/emblemsSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { RADIUS, SPACING } from "../../theme/layout";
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
      paddingTop: 11,
      paddingBottom: 10,
      paddingHorizontal: 6,
      marginBottom: 8,
      borderRadius: 14,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.goldHairline,
    },

    icon: {
      width: 40,
      height: 40,

      borderRadius: RADIUS.pill,

      marginBottom: 6,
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

      lineHeight: 18,
      minHeight: 36,
      alignSelf: "stretch",
      writingDirection: "rtl",
    },
  });
