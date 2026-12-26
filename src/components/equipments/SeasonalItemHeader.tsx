import React, { useMemo } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import SeasonalBadge from "./SeasonalBadge";
import {
  seasonExpiryLabel,
  seasonNameAr,
  variantRoleLabel,
  VARIANT_ROLE_ORDER,
  type SeasonalFields,
} from "../../lib/seasonal";

interface Variant extends SeasonalFields {
  id: string;
  name: { ar?: string; en?: string } | null;
}

interface Props {
  item: Variant;
  /** كل نسخ نفس العيلة — بتتعرض كشرائح عشان المستخدم يبدّل بينها. */
  family: Variant[];
  onOpenVariant: (itemId: string) => void;
}

/**
 * بلوك الموسم في شاشة المعدة: الشارة، اسم الموسم، آخر يوم، ونسخ المعدة حسب
 * فئة البطل. النص كله من الداتا — مفيش رقم موسم محروق في الكود.
 */
export default function SeasonalItemHeader({ item, family, onOpenVariant }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const variants = useMemo(() => {
    const rank = (role?: string | null) => {
      const index = VARIANT_ROLE_ORDER.indexOf((role ?? "") as never);
      return index === -1 ? VARIANT_ROLE_ORDER.length : index;
    };
    return [...family].sort((a, b) => rank(a.variant_role) - rank(b.variant_role));
  }, [family]);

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
        إحصاءات المعدة وتأثيرها بيتغيّروا حسب فئة البطل، والتأثير بيشتغل بعد المهارة الخارقة.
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
              const active = variant.id === item.id;
              return (
                <Pressable
                  key={variant.id}
                  onPress={() => {
                    if (!active) onOpenVariant(variant.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={decodeUnicodeEscapes(variant.name?.ar) || variant.id}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {variantRoleLabel(variant.variant_role) || variant.id}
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
    topRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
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
    chipsRow: {
      flexDirection: "row-reverse",
      gap: 6,
      paddingTop: 6,
      paddingBottom: 2,
    },
    chip: {
      height: 30,
      justifyContent: "center",
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    chipActive: {
      backgroundColor: theme.goldBorder,
      borderColor: theme.goldBright,
    },
    chipText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      lineHeight: 17,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    chipTextActive: {
      color: theme.textPrimary,
    },
  });
