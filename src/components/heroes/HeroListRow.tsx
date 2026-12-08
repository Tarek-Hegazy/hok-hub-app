import React, { useMemo } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";

import { Hero } from "../../store/slices/heroesSlice";
import ImageWithFallback from "../shared/ImageWithFallback";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { getHeroWorldIcon } from "./heroData";

interface Props {
  hero: Hero;
  onPress: () => void;
}

const getTierColor = (tier: string | null | undefined, theme: ThemeColors): string => {
  switch (tier) {
    case "S":
      return "#D4A84F";

    case "A":
      return "#6DBB4F";

    case "B":
      return "#E38B3D";

    case "C":
      return "#8B8B8B";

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
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object" && "ar" in item) {
          return String((item as { ar?: unknown }).ar || "").trim();
        }
        return "";
      })
      .filter(Boolean)
      .join(" • ");
  }

  if (typeof role === "object") {
    const roleObj = role as { ar?: unknown; all?: unknown };
    if (Array.isArray(roleObj.all) && roleObj.all.length > 0) {
      const allValues = roleObj.all
        .map((v: unknown) => (typeof v === "string" ? v.trim() : ""))
        .filter(Boolean);
      if (allValues.length > 0) return allValues.join(" • ");
    }
    if (typeof roleObj.ar === "string" && roleObj.ar.trim()) {
      return roleObj.ar.trim();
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
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object" && "ar" in item) {
          return String((item as { ar?: unknown }).ar || "").trim();
        }
        return "";
      })
      .filter(Boolean)
      .join(" • ");
  }

  if (typeof lane === "object" && "ar" in lane) {
    const arVal = (lane as { ar?: unknown }).ar;
    return typeof arVal === "string" ? arVal.trim() : "";
  }

  return "";
};

export default function HeroListRow({ hero, onPress }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const roles = useMemo(() => formatRolesText(hero.role), [hero.role]);

  const lane = useMemo(() => formatLaneText(hero.lane), [hero.lane]);

  const heroName =
    typeof hero.name === "string"
      ? (parseJsonIfNeeded(hero.name) as { ar?: string })?.ar || hero.name
      : hero.name?.ar || hero.name?.en || "";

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
        <Text numberOfLines={1} style={styles.name}>
          {heroName}
        </Text>

        <Text numberOfLines={1} style={styles.subtitle}>
          {roles}
          {lane ? (
            <Text numberOfLines={1} style={styles.lane}>
              {" - "}
              {lane}
            </Text>
          ) : null}
        </Text>
      </View>

      {/* Hero Image */}

      <ImageWithFallback
        uri={getHeroWorldIcon(hero) || hero.image_url || hero.full_image_url}
        style={styles.image}
        contentFit="cover"
      />
    </Pressable>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      height: 82,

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

      marginHorizontal: 12,

      alignItems: "flex-start",
    },

    name: {
      ...TYPOGRAPHY.body,

      color: theme.textPrimary,
    },

    subtitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      marginTop: 2,
    },

    lane: {
      ...TYPOGRAPHY.caption,

      color: theme.textMuted,

      marginTop: 2,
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
