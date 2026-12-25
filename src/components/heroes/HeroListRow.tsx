import React, { useMemo } from "react";
import { View, Text, StyleSheet, Pressable, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Hero } from "../../store/slices/heroesSlice";
import ImageWithFallback from "../shared/ImageWithFallback";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { decodeUnicodeEscapes, localizedText } from "./heroData";
import { getTierColor } from "../../theme/tierColors";
import { APP_FONT } from "../../theme/typography";

interface Props {
  hero: Hero;
  onPress: () => void;
  onVotePress?: () => void;
  isVoted?: boolean;
  voteDisabled?: boolean;
}

const parseJsonIfNeeded = (val: unknown): unknown => {
  if (typeof val !== "string") return val;
  const trimmed = val.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return val;
  try {
    return JSON.parse(trimmed);
  } catch {
    return val;
  }
};

const formatRolesText = (rawRole: unknown): string => {
  const role = parseJsonIfNeeded(rawRole);
  if (!role) return "";

  if (Array.isArray(role)) {
    return role
      .map((item: unknown) => {
        if (typeof item === "string") return decodeUnicodeEscapes(item);
        if (item && typeof item === "object" && ("ar" in item || "en" in item)) {
          return localizedText(item);
        }
        return "";
      })
      .filter(Boolean)
      .join(" • ");
  }

  if (typeof role === "object") {
    const roleObj = role as { ar?: unknown; all?: unknown };
    if (typeof roleObj.ar === "string" && roleObj.ar.trim()) {
      return decodeUnicodeEscapes(roleObj.ar);
    }
    if (Array.isArray(roleObj.all) && roleObj.all.length > 0) {
      const allValues = roleObj.all
        .map((v: unknown) => (typeof v === "string" ? decodeUnicodeEscapes(v) : ""))
        .filter(Boolean);
      if (allValues.length > 0) return allValues.join(" • ");
    }
  }

  return "";
};

const formatLaneText = (rawLane: unknown): string => {
  const lane = parseJsonIfNeeded(rawLane);
  if (!lane) return "";

  if (Array.isArray(lane)) {
    return lane
      .map((item: unknown) => {
        if (typeof item === "string") return decodeUnicodeEscapes(item);
        if (item && typeof item === "object" && ("ar" in item || "en" in item)) {
          return localizedText(item);
        }
        return "";
      })
      .filter(Boolean)
      .join(" • ");
  }

  if (typeof lane === "object" && ("ar" in lane || "en" in lane)) {
    return localizedText(lane);
  }

  return "";
};

export default function HeroListRow({
  hero,
  onPress,
  onVotePress,
  isVoted = false,
  voteDisabled = false,
}: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const roles = useMemo(() => formatRolesText(hero.role), [hero.role]);

  const lane = useMemo(() => formatLaneText(hero.lane), [hero.lane]);

  const heroName = localizedText(parseJsonIfNeeded(hero.name), "بطل");

  return (
    <View style={styles.container}>
      <Pressable
        // ليبل واضح للصف: بيخدم قارئ الشاشة، وبيخلي اختبار الدخان يقدر يفتح
        // شاشة البطل بشكل حتمي بدل ما يخمّن.
        accessibilityRole="button"
        accessibilityLabel={`افتح بطل ${hero.name?.ar ?? hero.name?.en ?? hero.id}`}
        style={({ pressed }) => [
          styles.rowPressable,
          pressed && { opacity: 0.9, backgroundColor: theme.surfaceElevated },
        ]}
        onPress={onPress}
      >
        {/* Tier */}

        <View
          style={[
            styles.tierContainer,
            {
              borderColor: getTierColor(hero.tier, theme),
            },
          ]}
        >
          <Text
            style={[
              styles.tierText,
              {
                color: getTierColor(hero.tier, theme),
              },
            ]}
          >
            {hero.tier || "-"}
          </Text>
        </View>

        {/* Content */}

        <View style={styles.content}>
          <Text numberOfLines={2} style={styles.name}>
            {heroName}
          </Text>

          <Text numberOfLines={2} style={styles.subtitle}>
            {roles}
            {lane ? (
              <Text style={styles.lane}>
                {" - "}
                {lane}
              </Text>
            ) : null}
          </Text>
        </View>

        {/* Hero Image */}

        <ImageWithFallback
          uri={hero.image_url || hero.full_image_url}
          style={styles.image}
          contentFit="cover"
        />
      </Pressable>
      {onVotePress ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isVoted ? "هذا هو تصويتك الحالي" : "صوّت لهذا البطل"}
          accessibilityState={{ selected: isVoted, disabled: voteDisabled }}
          onPress={onVotePress}
          style={styles.voteButton}
          hitSlop={8}
          disabled={voteDisabled}
        >
          <Ionicons
            name={isVoted ? "heart" : "heart-outline"}
            size={22}
            color={isVoted ? theme.error : theme.primary}
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      alignItems: "center",
      width: "100%",
      backgroundColor: theme.surface,
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    rowPressable: {
      minHeight: 82,
      flexDirection: "row-reverse",
      alignItems: "center",
      flex: 1,
      minWidth: 0,
      paddingHorizontal: 8,
    },
    voteButton: {
      width: 40,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
    },

    image: {
      width: 54,
      height: 54,

      borderRadius: RADIUS.pill,
      overflow: "hidden",

      borderWidth: BORDER.hairline,
      borderColor: theme.border,
    },

    content: {
      flex: 1,
      minWidth: 0,

      marginHorizontal: SPACING.md,

      alignItems: "flex-end",
    },

    name: {
      ...TYPOGRAPHY.body,

      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },

    subtitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      marginTop: 2,
      textAlign: "right",
      writingDirection: "rtl",
      flexShrink: 1,
    },

    lane: {
      ...TYPOGRAPHY.caption,

      color: theme.textMuted,

      marginTop: 2,
      textAlign: "right",
      writingDirection: "rtl",
    },

    tierContainer: {
      width: 30,
      height: 30,

      borderRadius: RADIUS.md,

      borderWidth: BORDER.focus,

      justifyContent: "center",
      alignItems: "center",
    },

    tierText: {
      fontSize: 18,
      lineHeight: 20,
      includeFontPadding: false,
      textAlignVertical: "center",
      transform: [{ translateY: 2.375 }],
      fontFamily: APP_FONT.bold,
    },
  });
