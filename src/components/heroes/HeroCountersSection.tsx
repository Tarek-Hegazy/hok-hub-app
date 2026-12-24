import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { Hero } from "../../store/slices/heroesSlice";
import { relationsFor } from "../../lib/heroMatchups";
import CollapsibleSection from "../shared/CollapsibleSection";
import HeroAvatar from "./HeroAvatar";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../../navigation/types";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  // نفس حساب شاشة «كونتر الهيرو» بالحرف: اتحاد العمودين بقاعدة ±٣/±١.
  hero: Hero;
  partnerHeroIds?: Hero["partnerHeroIds"];
  allHeroes: Hero[];
}

export default function HeroCountersSection({
  hero,
  partnerHeroIds,
  allHeroes,
}: Props) {
  const { theme } = useTheme();
  const navigation = useNavigation<AppNavigationProp>();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const resolveIds = (ids: Hero["goodAgainstHeroIds"]) =>
    (ids || [])
      .map(String)
      .filter(
        (id, index, list) =>
          list.indexOf(id) === index && allHeroes.some((hero) => String(hero.id) === id),
      );
  const resolvedPartners = resolveIds(partnerHeroIds);
  const relations = relationsFor(hero, allHeroes);
  const resolvedGoodAgainst = relations.beats;
  const resolvedWeakAgainst = relations.loses;

  const hasPartners = resolvedPartners.length > 0;
  const hasGoodAgainst = resolvedGoodAgainst.length > 0;
  const hasWeakAgainst = resolvedWeakAgainst.length > 0;

  if (!hasPartners && !hasGoodAgainst && !hasWeakAgainst) {
    return null;
  }

  return (
    // مفتوح افتراضيًا: ده الأكورديون الوحيد في تاب «المواجهات»، فكان التاب
    // بيفتح على شاشة فاضية فيها عنوان مقفول بس.
    <CollapsibleSection title="التوافق والمواجهات" defaultExpanded>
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
              {resolvedPartners.map((heroId) => (
                <HeroAvatar
                  key={String(heroId)}
                  heroId={String(heroId)}
                  borderColor={theme.primary}
                  onPress={() => navigation.navigate("HeroDetail", { heroId: String(heroId) })}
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
              {resolvedGoodAgainst.map((entry) => (
                <View key={String(entry.hero.id)} style={styles.strengthItem}>
                  <HeroAvatar
                    heroId={String(entry.hero.id)}
                    borderColor={theme.success}
                    onPress={() =>
                      navigation.navigate("HeroDetail", { heroId: String(entry.hero.id) })
                    }
                  />
                  <Text style={[styles.strengthText, { color: theme.success }]}>
                    {String(entry.strength)}
                  </Text>
                </View>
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
              {resolvedWeakAgainst.map((entry) => (
                <View key={String(entry.hero.id)} style={styles.strengthItem}>
                  <HeroAvatar
                    heroId={String(entry.hero.id)}
                    borderColor={theme.error}
                    onPress={() =>
                      navigation.navigate("HeroDetail", { heroId: String(entry.hero.id) })
                    }
                  />
                  <Text style={[styles.strengthText, { color: theme.error }]}>
                    {String(entry.strength)}
                  </Text>
                </View>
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
    strengthItem: {
      alignItems: "center",
    },

    strengthText: {
      ...TYPOGRAPHY.caption,
      marginTop: 2,
    },

    container: {
      paddingHorizontal: 5,
    },

    card: {
      backgroundColor: theme.surface,

      borderWidth: BORDER.hairline,

      borderRadius: RADIUS.card,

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
      // «شركاء الفريق» و«جيد ضد» و«ضعيف ضد» على اليمين فوق الأفاتارات.
      textAlign: "right",
      writingDirection: "rtl",
    },

    heroesContainer: {
      flexDirection: "row-reverse",

      flexWrap: "wrap",

      gap: 12,
    },
  });
}
