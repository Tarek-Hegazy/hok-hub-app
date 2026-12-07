import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Hero } from "../../store/slices/heroesSlice";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { getHeroTextList, localizedText } from "./heroData";

interface Props {
  hero: Hero;
}

export default function HeroStoryAndGuide({ hero }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const description = localizedText(hero.description);
  const playstyle = localizedText(hero.playstyleGuide);
  const story = hero.hero_story && typeof hero.hero_story === "object" ? hero.hero_story : null;
  const legacyStory = story ? localizedText(story) : "";
  const storySections = story ? ["cg", "world", "techVideos"].flatMap((key) => {
    const value = (story as Record<string, unknown>)[key];
    return getHeroTextList(value).map((text) => ({ key, text }));
  }) : [];
  const extraSections = ([
    ["stats", hero.stats],
    ["patch_history", hero.patch_history],
    ["skins", hero.skins],
    ["wallpapers", hero.wallpapers],
  ] as const).flatMap(([key, value]) => getHeroTextList(value).map((text) => ({ key, text })));
  const hasDescription = !!description;
  const hasPlaystyle = !!playstyle;
  const hasStrengths = !!hero.strengths?.length;
  const hasWeaknesses = !!hero.weaknesses?.length;

  if (!hasDescription && !hasPlaystyle && !hasStrengths && !hasWeaknesses && !legacyStory && !storySections.length && !extraSections.length) {
    return null;
  }

  return (
    <View style={styles.container}>
      {hasDescription && (
        <>
          <Text style={styles.sectionTitle}>نبذة</Text>
          <Text style={styles.descriptionText}>{description}</Text>
        </>
      )}

      {hasPlaystyle && (
        <>
          {(hasDescription || hasStrengths || hasWeaknesses) && (
            <View style={styles.separator} />
          )}

          <Text style={styles.sectionTitle}>أسلوب اللعب</Text>

          <Text style={styles.descriptionText}>{playstyle}</Text>
        </>
      )}

      {storySections.map(({ key, text }, index) => (
        <React.Fragment key={`${key}-${index}`}>
          {(index > 0 || hasDescription || hasPlaystyle) && <View style={styles.separator} />}
          <Text style={styles.sectionTitle}>{key === "cg" ? "القصة" : key === "world" ? "العالم" : "فيديوهات تقنية"}</Text>
          <Text style={styles.descriptionText}>{text}</Text>
        </React.Fragment>
      ))}
      {!!legacyStory && (
        <>
          {(hasDescription || hasPlaystyle) && <View style={styles.separator} />}
          <Text style={styles.sectionTitle}>القصة</Text>
          <Text style={styles.descriptionText}>{legacyStory}</Text>
        </>
      )}

      {extraSections.map(({ key, text }, index) => (
        <React.Fragment key={`${key}-${index}`}>
          <View style={styles.separator} />
          <Text style={styles.sectionTitle}>{key === "stats" ? "الإحصائيات" : key === "patch_history" ? "تاريخ التحديثات" : key === "skins" ? "الأزياء" : "الخلفيات"}</Text>
          <Text style={styles.descriptionText}>{text}</Text>
        </React.Fragment>
      ))}

      {hasStrengths && (
        <>
          <View style={styles.separator} />

          <Text style={styles.sectionTitle}>نقاط القوة</Text>

          <View style={styles.tagsContainer}>
            {hero.strengths?.map((item, index) => (
              <View key={index} style={styles.strengthChip}>
                <Text style={styles.strengthIcon}>✓</Text>

                <Text style={styles.strengthText}>{item}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      {hasWeaknesses && (
        <>
          <View style={styles.separator} />

          <Text style={styles.sectionTitle}>نقاط الضعف</Text>

          <View style={styles.tagsContainer}>
            {hero.weaknesses?.map((item, index) => (
              <View key={index} style={styles.weaknessChip}>
                <Text style={styles.weaknessIcon}>⚠</Text>

                <Text style={styles.weaknessText}>{item}</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      // marginHorizontal: 5,
      marginBottom: 15,

      backgroundColor: theme.surface,
      borderWidth: 0.7,
      borderColor: theme.border,
      borderRadius: 16,
      paddingHorizontal: 15,
      paddingVertical: 12,
    },

    sectionTitle: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textHighlight,

      writingDirection: "rtl",

      marginBottom: 8,
    },

    descriptionText: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      writingDirection: "rtl",
    },

    separator: {
      height: 1,

      backgroundColor: theme.separator,

      marginVertical: 8,
    },

    tagsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },

    strengthChip: {
      flexDirection: "row",
      alignItems: "center",

      gap: 5,

      backgroundColor: "rgba(65, 201, 122, 0.10)",

      borderWidth: 1,
      borderColor: "rgba(65, 201, 122, 0.25)",

      borderRadius: 999,

      paddingHorizontal: 10,
      paddingVertical: 6,
    },

    strengthText: {
      ...TYPOGRAPHY.chip,
      color: theme.textPrimary,
    },
    strengthIcon: {
      fontSize: 11,
      fontWeight: "700",

      color: theme.success,
    },

    weaknessChip: {
      flexDirection: "row",
      alignItems: "center",

      gap: 5,

      backgroundColor: "rgba(244, 185, 66, 0.08)",

      borderWidth: 1,
      borderColor: "rgba(244, 185, 66, 0.20)",

      borderRadius: 999,

      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    weaknessIcon: {
      fontSize: 11,

      color: theme.warning,
    },
    weaknessText: {
      ...TYPOGRAPHY.chip,
      color: theme.textPrimary,
    },
  });
