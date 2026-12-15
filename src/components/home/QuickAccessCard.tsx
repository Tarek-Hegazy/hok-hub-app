// src/components/shared/QuickAccessCard.tsx

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import ImageWithFallback from "../shared/ImageWithFallback";
import { LinearGradient } from "expo-linear-gradient";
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
  imageSource?: any;
  subtitle?: string; // ✨ ١. إضافة prop جديد لاستقبال عدد المشاهدات
}

export default function QuickAccessCard({
  title,
  imageUri,
  onPress,
  viewCount,
  imageSource,
  subtitle,
}: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      {imageSource ? <Image source={imageSource} style={styles.image} resizeMode="cover" /> : <ImageWithFallback uri={imageUri} style={styles.image} />}
      <LinearGradient colors={["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.92)"]} locations={[0.35, 0.7, 1]} style={styles.overlay} />
      <View style={styles.textWrap}>
        <Text style={styles.title}>{decodeUnicodeEscapes(title)}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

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
      aspectRatio: 1.12,

      borderRadius: RADIUS.lg,
      overflow: "hidden",

      justifyContent: "flex-end",
      alignItems: "stretch",

      borderWidth: 1,
      borderColor: theme.primary,

      backgroundColor: theme.surface,
      position: "relative",

      ...getSchemeShadows(mode).card,
    },

    image: {
      position: "absolute",
      top: 0, left: 0, right: 0, bottom: 0,
      width: "100%", height: "100%",
    },

    overlay: {
      ...StyleSheet.absoluteFillObject,
      
    },

    textWrap: { padding: 12, alignItems: "flex-end" },
    subtitle: { ...TYPOGRAPHY.bodySmall, color: "#E8DCC2", textAlign: "right", marginTop: 2 },
    title: {
      ...TYPOGRAPHY.h4,

      color: theme.onImage,

      textAlign: "right",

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
