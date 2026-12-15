// src/components/shared/QuickAccessCard.tsx

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import ImageWithFallback from "../shared/ImageWithFallback";
import { Ionicons } from "@expo/vector-icons";
import { RADIUS, SPACING } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";
import { formatViewCount } from "../../utils/formatViewCount"; // دالة جديدة لتنسيق عدد المشاهدات
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface Props {
  title: string;
  imageUri: string | null | undefined;
  onPress: () => void;
  viewCount?: number;
  imageSource?: any; // ✨ ١. إضافة prop جديد لاستقبال عدد المشاهدات
}

export default function QuickAccessCard({
  title,
  imageUri,
  onPress,
  viewCount,
  imageSource,
}: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      {imageSource ? <Image source={imageSource} style={styles.image} resizeMode="cover" /> : <ImageWithFallback uri={imageUri} style={styles.image} />}
      <View style={styles.overlay} />
      <Text style={styles.title}>{decodeUnicodeEscapes(title)}</Text>

      {viewCount !== undefined && (
        <View style={styles.viewCountBadge}>
          <Ionicons name="people-outline" size={14} color={theme.onImage} />
          <Text style={styles.viewCountText}>{formatViewCount(viewCount)}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      flex: 1,
      aspectRatio: 1.8,

      borderRadius: RADIUS.lg,
      overflow: "hidden",

      justifyContent: "center",
      alignItems: "center",

      borderWidth: 1,
      borderColor: theme.primary,

      backgroundColor: theme.surface,
      position: "relative",

      ...getSchemeShadows(mode).card,
    },

    image: {
      ...StyleSheet.absoluteFillObject,
    },

    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.52)",
    },

    title: {
      ...TYPOGRAPHY.h4,

      color: theme.onImage,

      textAlign: "center",

      paddingHorizontal: SPACING.sm,

      textShadowColor: "rgba(0,0,0,0.8)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 8,
    },

    viewCountBadge: {
      position: "absolute",

      top: SPACING.sm,
      right: SPACING.sm,

      flexDirection: "row-reverse",
      alignItems: "center",

      backgroundColor: "rgba(0,0,0,0.55)",

      borderWidth: 1,
      borderColor: theme.badgeBorder,

      borderRadius: RADIUS.pill,

      paddingHorizontal: SPACING.sm,
      paddingVertical: 3,
    },

    viewCountText: {
      ...TYPOGRAPHY.badge,

      color: theme.onImage,

      marginRight: 4,
    },
  });
