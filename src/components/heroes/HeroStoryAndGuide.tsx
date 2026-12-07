import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Hero } from "../../store/slices/heroesSlice";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

interface Props {
  hero: Hero;
}

export default function HeroStoryAndGuide({ hero }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasDescription = !!hero.description?.ar;
  const hasPlaystyle = !!hero.playstyleGuide?.ar;
  const hasStrengths = !!hero.strengths?.length;
  const hasWeaknesses = !!hero.weaknesses?.length;

  if (!hasDescription && !hasPlaystyle && !hasStrengths && !hasWeaknesses) {
    return null;
  }

  return (
    <View style={styles.container}>
      {hasDescription && (
        <>
          <Text style={styles.sectionTitle}>نبذة</Text>
          <Text style={styles.descriptionText}>{hero.description?.ar}</Text>
        </>
      )}

      {hasPlaystyle && (
        <>
          {(hasDescription || hasStrengths || hasWeaknesses) && (
            <View style={styles.separator} />
          )}

          <Text style={styles.sectionTitle}>أسلوب اللعب</Text>

          <Text style={styles.descriptionText}>{hero.playstyleGuide?.ar}</Text>
        </>
      )}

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
