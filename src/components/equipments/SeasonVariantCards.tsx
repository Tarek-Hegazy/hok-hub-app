import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import type { SeasonVariant } from "../../lib/seasonal";

interface RecipeItem {
  item_id: string;
  quantity: number;
}

interface Props {
  variants: SeasonVariant[];
  /** أسماء المكوّنات بالعربي، من جدول المعدات (الوصفة بتتخزن بالـid). */
  componentNames: Record<string, string>;
}

/**
 * كارت لكل فئة بطل: اسم الفئة، الإحصاءات، الوصفة، وسطر تأثير ما بعد الألتميت.
 * المعدة واحدة في القايمة — التفاصيل هنا هي اللي بتختلف.
 */
export default function SeasonVariantCards({ variants, componentNames }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const recipeLabel = (recipe: RecipeItem[] | null | undefined) =>
    (recipe ?? [])
      .map((entry) => componentNames[entry.item_id] ?? entry.item_id)
      .filter(Boolean)
      .join(" + ");

  return (
    <View style={styles.wrap}>
      {variants.map((variant) => (
        <View key={variant.role} style={styles.card}>
          <View style={styles.headRow}>
            <Text style={styles.role}>{variant.role_ar}</Text>
          </View>

          <View style={styles.statsRow}>
            {(variant.attributes ?? []).map((attribute, index) => (
              <View key={`${variant.role}-${index}`} style={styles.statPill}>
                <Text style={styles.statValue}>
                  {decodeUnicodeEscapes(String(attribute.value))}
                </Text>
                <Text style={styles.statName} numberOfLines={1}>
                  {decodeUnicodeEscapes(attribute.name?.ar ?? "")}
                </Text>
              </View>
            ))}
          </View>

          {variant.recipe?.length ? (
            <Text style={styles.recipe}>
              <Text style={styles.recipeLabel}>الوصفة: </Text>
              {recipeLabel(variant.recipe)}
            </Text>
          ) : null}

          <Text style={styles.effect}>{decodeUnicodeEscapes(variant.ultimate_ar)}</Text>
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: { marginHorizontal: SPACING.md, marginBottom: SPACING.sm, gap: SPACING.sm },
    card: {
      padding: SPACING.sm,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    headRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    role: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      lineHeight: 20,
      color: theme.goldBright,
      writingDirection: "rtl",
      textAlign: "right",
    },
    statsRow: {
      marginTop: 6,
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
    },
    statPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.sm,
      backgroundColor: theme.backgroundSecondary,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    statValue: {
      fontFamily: APP_FONT.bold,
      fontSize: 11.5,
      lineHeight: 16,
      color: theme.barActive,
    },
    statName: {
      fontFamily: APP_FONT.regular,
      fontSize: 10.5,
      lineHeight: 15,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    recipe: {
      marginTop: 6,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 18,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    recipeLabel: { color: theme.goldBright, fontFamily: APP_FONT.bold },
    effect: {
      marginTop: 6,
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 19,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
  });
