import React, { useMemo } from "react";
import { Text, StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { Emblem } from "../../store/slices/emblemsSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { RADIUS, SPACING } from "../../theme/layout";
import { localizedText } from "../heroes/heroData";

function roleIcon(name: string): any {
  if (name.includes("ساحر")) return "sparkles";
  if (name.includes("رامي") || name.includes("قناص")) return "locate";
  if (name.includes("مقاتل")) return "flame";
  if (name.includes("مدرع") || name.includes("مدافع")) return "shield";
  if (name.includes("سفاح") || name.includes("قاتل")) return "skull";
  if (name.includes("داعم") || name.includes("دعم")) return "heart";
  return "diamond";
}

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
      <View style={[styles.icon, styles.iconBadge]}>
        <Ionicons name={roleIcon(localizedText(emblem.name, ""))} size={22} color={theme.primary} />
      </View>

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

      paddingVertical: 6,
      paddingHorizontal: 4,

      marginBottom: 8,

      borderRadius: 14,

      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,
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
