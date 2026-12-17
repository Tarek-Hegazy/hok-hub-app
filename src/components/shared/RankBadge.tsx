import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HokRank } from "../../constants/ranks";
import ImageWithFallback from "./ImageWithFallback";
import { APP_FONT } from "../../theme/typography";

interface Props {
  rank: HokRank;
  size?: number;
}

export default function RankBadge({ rank, size = 40 }: Props) {
  if (rank.badge_url) {
    return (
      <ImageWithFallback
        uri={rank.badge_url}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="contain"
      />
    );
  }

  return (
    <View
      accessibilityLabel={rank.name_ar}
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: rank.accent_color,
          backgroundColor: `${rank.accent_color}22`,
        },
      ]}
    >
      <Ionicons name="shield" size={size * 0.52} color={rank.accent_color} />
      <Text style={[styles.order, { color: rank.accent_color, fontSize: Math.max(8, size * 0.22) }]}>
        {rank.tier_order}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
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
