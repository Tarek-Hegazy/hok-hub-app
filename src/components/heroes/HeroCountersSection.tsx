import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { Hero } from "../../store/slices/heroesSlice";
import CollapsibleSection from "../shared/CollapsibleSection";
import HeroAvatar from "./HeroAvatar";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";

interface Props {
  goodAgainst: Hero["goodAgainstHeroIds"];
  weakAgainst: Hero["weakAgainstHeroIds"];
  partnerHeroIds?: Hero["partnerHeroIds"];
}

export default function HeroCountersSection({
  goodAgainst,
  weakAgainst,
  partnerHeroIds,
}: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasPartners = !!partnerHeroIds?.length;
  const hasGoodAgainst = !!goodAgainst?.length;
  const hasWeakAgainst = !!weakAgainst?.length;

  if (!hasPartners && !hasGoodAgainst && !hasWeakAgainst) {
    return null;
  }

  return (
    <CollapsibleSection title="التوافق والمواجهات">
      <View style={styles.container}>
        {hasPartners && (
          <View
            style={[
              styles.card,
              {
                borderColor: theme.primary,
              },
            ]}
          >
            <View
              style={[
                styles.topBar,
                {
                  backgroundColor: theme.primary,
                },
              ]}
            />

            <Text
              style={[
                styles.sectionTitle,
                {
                  color: theme.primary,
                },
              ]}
            >
              شركاء الفريق
            </Text>

            <View style={styles.heroesContainer}>
              {partnerHeroIds?.map((heroId) => (
                <HeroAvatar
                  key={heroId}
                  heroId={heroId}
                  borderColor={theme.primary}
                />
              ))}
            </View>
          </View>
        )}

        {hasGoodAgainst && (
          <View
            style={[
              styles.card,
              {
                borderColor: theme.success,
              },
            ]}
          >
            <View
              style={[
                styles.topBar,
                {
                  backgroundColor: theme.success,
                },
              ]}
            />

            <Text
              style={[
                styles.sectionTitle,
                {
                  color: theme.success,
                },
              ]}
            >
              جيد ضد
            </Text>

            <View style={styles.heroesContainer}>
              {goodAgainst?.map((heroId) => (
                <HeroAvatar
                  key={heroId}
                  heroId={heroId}
                  borderColor={theme.success}
                />
              ))}
            </View>
          </View>
        )}

        {hasWeakAgainst && (
          <View
            style={[
              styles.card,
              {
                borderColor: theme.error,
              },
            ]}
          >
            <View
              style={[
                styles.topBar,
                {
                  backgroundColor: theme.error,
                },
              ]}
            />

            <Text
              style={[
                styles.sectionTitle,
                {
                  color: theme.error,
                },
              ]}
            >
              ضعيف ضد
            </Text>

            <View style={styles.heroesContainer}>
              {weakAgainst?.map((heroId) => (
                <HeroAvatar
                  key={heroId}
                  heroId={heroId}
                  borderColor={theme.error}
                />
              ))}
            </View>
          </View>
        )}
      </View>
    </CollapsibleSection>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    container: {
      paddingHorizontal: 5,
    },

    card: {
      backgroundColor: theme.surface,

      borderWidth: 1,

      borderRadius: 14,

      padding: 12,

      marginBottom: 12,

      overflow: "hidden",
    },

    topBar: {
      position: "absolute",

      top: 0,
      left: 0,
      right: 0,

      height: 3,
    },

    sectionTitle: {
      ...TYPOGRAPHY.bigCaption,

      marginBottom: 12,
    },

    heroesContainer: {
      flexDirection: "row-reverse",

      flexWrap: "wrap",

      gap: 12,
    },
  });
}
