import React, { useMemo } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import SeasonalBadge from "./SeasonalBadge";
import {
  seasonExpiryLabel,
  seasonNameAr,
  type SeasonVariant,
  type SeasonalFields,
} from "../../lib/seasonal";

interface Props extends SeasonalFields {
  /** كل نسخ المعدة حسب فئة البطل. */
  variants: SeasonVariant[];
  /** النسخة المعروضة دلوقتي. */
  selectedRole: string | null;
  onSelectRole: (role: string) => void;
}

/**
 * بلوك الموسم في شاشة المعدة: الشارة، اسم الموسم، آخر يوم، ومفتاح فئات
 * البطل. المعدة واحدة في القايمة، والست نسخ بتتبدل من هنا.
 */
export default function SeasonalItemHeader({
  variants,
  selectedRole,
  onSelectRole,
  ...item
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <SeasonalBadge />
        <Text style={styles.seasonName} numberOfLines={1}>
          {seasonNameAr(item)}
        </Text>
      </View>
      <Text style={styles.expiry}>{seasonExpiryLabel(item)}</Text>
      <Text style={styles.note}>
        إحصاءات المعدة والوصفة وتأثير المهارة الخارقة بيتغيّروا حسب فئة البطل — اختار فئة بطلك تحت.
      </Text>

      {variants.length > 1 ? (
        <>
          <Text style={styles.familyTitle}>نسخة المعدة لفئة بطلك</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {variants.map((variant) => {
              const active = variant.role === selectedRole;
              return (
                <Pressable
                  key={variant.role}
                  onPress={() => {
                    if (!active) onSelectRole(variant.role);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={variant.role_ar}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {variant.role_ar}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      marginHorizontal: SPACING.md,
      marginBottom: SPACING.sm,
      padding: SPACING.sm,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
    },
    topRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    seasonName: {
      flex: 1,
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      lineHeight: 20,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    expiry: {
      marginTop: 4,
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      lineHeight: 18,
      color: theme.goldBright,
      writingDirection: "rtl",
      textAlign: "right",
    },
    note: {
      marginTop: 2,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 18,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    familyTitle: {
      marginTop: SPACING.xs,
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      lineHeight: 18,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    chipsRow: { flexDirection: "row-reverse", gap: 6, paddingTop: 6, paddingBottom: 2 },
    chip: {
      height: 30,
      justifyContent: "center",
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    chipActive: { backgroundColor: theme.goldBorder, borderColor: theme.goldBright },
    chipText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      lineHeight: 17,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    chipTextActive: { color: theme.textPrimary },
  });
