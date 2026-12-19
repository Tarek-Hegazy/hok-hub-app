import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HokRank } from "../../constants/ranks";
import ImageWithFallback from "./ImageWithFallback";
import { APP_FONT } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";

interface Props {
  rank: HokRank;
  size?: number;
}

/**
 * شعار الرانك جوّه دايرة بلون السطح وحد دهبي خفيف.
 * الدايرة بتخلي أي صورة تطلع نضيفة سواء كانت شفافة أو بخلفية بيضا،
 * ونفس الشكل بيستخدم في الأونبوردينج والبروفايل.
 */
export default function RankBadge({ rank, size = 40 }: Props) {
  const { theme } = useTheme();

  const border = 1;
  const padding = Math.max(2, Math.round(size * 0.1));
  const inner = Math.max(8, size - border * 2 - padding * 2);

  const ring = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: border,
    borderColor: theme.goldBorder,
    backgroundColor: theme.surfaceElevated,
    padding,
  };

  if (rank.badge_url) {
    return (
      <View style={[styles.ring, ring]}>
        <ImageWithFallback
          uri={rank.badge_url}
          style={{ width: inner, height: inner, borderRadius: inner / 2 }}
          contentFit="contain"
        />
      </View>
    );
  }

  return (
    <View accessibilityLabel={rank.name_ar} style={[styles.ring, ring]}>
      <View
        style={[
          styles.fallback,
          {
            width: inner,
            height: inner,
            borderRadius: inner / 2,
            borderColor: rank.accent_color,
            backgroundColor: `${rank.accent_color}22`,
          },
        ]}
      >
        <Ionicons name="shield" size={inner * 0.52} color={rank.accent_color} />
        <Text
          style={[styles.order, { color: rank.accent_color, fontSize: Math.max(8, inner * 0.22) }]}
        >
          {rank.tier_order}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: "center",
    justifyContent: "center",
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    overflow: "hidden",
  },
  order: {
    position: "absolute",
    bottom: 1,
    fontFamily: APP_FONT.bold,
    lineHeight: 10,
  },
});
