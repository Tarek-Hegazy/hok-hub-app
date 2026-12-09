import React, { useMemo } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";

import { Hero } from "../../store/slices/heroesSlice";
import ImageWithFallback from "../shared/ImageWithFallback";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { decodeUnicodeEscapes, localizedText } from "./heroData";

interface Props {
  hero: Hero;
  onPress: () => void;
}

const getTierColor = (tier: string | null | undefined, theme: ThemeColors): string => {
  switch (tier) {
    case "S":
      return theme.primary;

    case "A":
      return theme.success;

    case "B":
      return theme.warning;

    case "C":
      return theme.textMuted;

    default:
      return theme.textMuted;
  }
};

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

export default function HeroListRow({ hero, onPress }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const roles = useMemo(() => formatRolesText(hero.role), [hero.role]);

  const lane = useMemo(() => formatLaneText(hero.lane), [hero.lane]);

  const heroName = localizedText(parseJsonIfNeeded(hero.name), "بطل");

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        pressed && {
          transform: [{ scale: 0.98 }],
          opacity: 0.9,
        },
        pressed && {
          backgroundColor: theme.surfaceElevated,
        },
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
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      minHeight: 94,

      flexDirection: "row-reverse",

      alignItems: "center",

      width: "100%",

      paddingHorizontal: 10,

      backgroundColor: theme.surface,

      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },

    image: {
      width: 60,
      height: 60,

      borderRadius: 30,
      overflow: "hidden",

      borderWidth: 1,
      borderColor: theme.border,
    },

    content: {
      flex: 1,
      minWidth: 0,

      marginHorizontal: 12,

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
      width: 42,
      height: 42,

      borderRadius: 12,

      borderWidth: 2,

      justifyContent: "center",
      alignItems: "center",
    },

    tierText: {
      fontSize: 18,
      fontWeight: "800",
    },
  });
