import React, { useMemo } from "react";
import { View, Text, StyleSheet, ImageBackground } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { getLaneLabels, getRoleLabels, getTopHeroStats, localizedText } from "./heroData";

interface Props {
  hero: Hero;
}

const getTierColor = (tier?: string | null) => {
  switch (tier) {
    case "S":
      return "#D4AF37";

    case "A":
      return "#57C84D";

    case "B":
      return "#F59E0B";

    case "C":
      return "#9CA3AF";

    default:
      return "#EF4444";
  }
};

export default function HeroHeader({ hero }: Props) {
  const { theme, mode } = useTheme();

  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  const difficulty = hero.difficulty || 0;
  const labels = [...getRoleLabels(hero.role), ...getLaneLabels(hero.lane)];
  const stats = getTopHeroStats(hero);

  return (
    <View style={styles.container}>
      <ImageBackground
        source={{
          uri: hero.full_image_url || hero.image_url || "",
        }}
        style={styles.heroImage}
        resizeMode="cover"
      >
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.25)", theme.background]}
          style={styles.gradient}
        />
      </ImageBackground>

      <View style={styles.content}>
        <View style={styles.nameRow}>
          <View
            style={[
              styles.tierBadge,
              {
                borderColor: getTierColor(hero.tier),
              },
            ]}
          >
            <Text
              style={[
                styles.tierText,
                {
                  color: getTierColor(hero.tier),
                },
              ]}
            >
              {hero.tier || "-"}
            </Text>
          </View>

          <View style={styles.heroInfo}>
            <Text style={styles.heroName} numberOfLines={1}>
              {localizedText(hero.name, "بطل")}{localizedText(hero.name?.en) ? <Text style={styles.heroNameEn}> - {localizedText(hero.name?.en)}</Text> : null}
            </Text>

            {!!localizedText(hero.hero_title) && <Text style={styles.heroTitle}>{localizedText(hero.hero_title)}</Text>}
          </View>
        </View>

        {/* <View style={styles.roleContainer}>
          <Text style={styles.roleText}>
            {hero.role?.map((r) => r.ar).join(" • ")}
          </Text>

          <Text style={styles.separator}>•</Text>

          <Text style={styles.roleText}>
            {hero.lane?.map((l) => l.ar).join(" • ")}
          </Text>
        </View> */}

        {/* {!!hero.hero_tags?.length && (
          <View style={styles.tagsContainer}>
            {hero.hero_tags.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )} */}

        <View style={styles.tagsContainer}>
          {labels.map((label, index) => (
            <View key={`${label.en || label.ar || "tag"}-${index}`} style={styles.tag}>
              <Text style={styles.tagText}>{label.ar || label.en}</Text>
            </View>
          ))}
        </View>

        {!!stats.length && (
          <View style={styles.statsRow}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.statChip}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.difficultySection}>
          <Text style={styles.difficultyLabel}>الصعوبة</Text>

          <View style={styles.difficultyBar}>
            {[1, 2, 3, 4, 5].map((item) => (
              <View
                key={item}
                style={[
                  styles.difficultySegment,

                  item <= difficulty
                    ? {
                        backgroundColor:
                          difficulty <= 2
                            ? "#57C84D"
                            : difficulty <= 3
                              ? theme.primary
                              : "#EF4444",
                      }
                    : {
                        backgroundColor: theme.surfaceElevated,
                      },
                ]}
              />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function createStyles(theme: ThemeColors, mode: "light" | "dark") {
  return StyleSheet.create({
    container: {
      marginBottom: 12,
    },

    heroImage: {
      height: 180,
      justifyContent: "flex-end",
      overflow: "hidden",
    },

    gradient: {
      ...StyleSheet.absoluteFillObject,
    },

    content: {
      paddingHorizontal: 16,
      marginTop: -18,
    },

    nameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },

    tierBadge: {
      minWidth: 38,
      height: 38,

      paddingHorizontal: 10,

      borderRadius: 8,

      borderWidth: 1.5,

      justifyContent: "center",
      alignItems: "center",
    },

    tierText: {
      color: "#fff",
      fontSize: 24,
      fontWeight: "800",
    },

    heroInfo: {
      flex: 1,
    },

    heroName: {
      ...TYPOGRAPHY.h1,
      color: mode === "light" ? theme.textPrimary : "#fff",
      textShadowColor: mode === "light" ? "rgba(255,253,248,0.9)" : "rgba(0,0,0,0.45)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 4,
    },

    heroNameEn: {
      ...TYPOGRAPHY.caption,
      color: mode === "light" ? theme.textHighlight : theme.accent,
      writingDirection: "ltr",
    },

    heroTitle: {
      ...TYPOGRAPHY.caption,
      color: theme.primary,
      marginTop: 2,
    },

    roleContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginTop: 10,
      gap: 8,
    },

    roleText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
    },

    separator: {
      color: theme.primary,
    },

    difficultySection: {
      marginTop: 10,
    },

    statsRow: {
      flexDirection: "row-reverse",
      gap: 8,
      marginTop: 10,
    },

    statChip: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: 10,
      borderWidth: 1,
      flex: 1,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },

    statValue: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textHighlight,
    },

    statLabel: {
      ...TYPOGRAPHY.chip,
      color: theme.textSecondary,
    },

    difficultyLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      marginBottom: 8,
    },

    difficultyBar: {
      flexDirection: "row-reverse",
      gap: 3,
    },

    difficultySegment: {
      flex: 1,
      height: 4,
      borderRadius: 999,
    },

    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 10,
    },

    tag: {
      backgroundColor: theme.surfaceElevated,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
    },

    tagText: {
      ...TYPOGRAPHY.chip,
      color: theme.textPrimary,
    },
  });
}
