import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import SeasonalBadge from "./SeasonalBadge";
import {
  seasonExpiryLabel,
  seasonNameAr,
  type SeasonalFields,
} from "../../lib/seasonal";

// SeasonalFields هو نفس شكل الـprops، فالتعريف المباشر أوضح من interface فاضي.
type Props = SeasonalFields;

/**
 * بلوك الموسم في شاشة المعدة: الشارة، اسم الموسم، آخر يوم، ومفتاح فئات
 * البطل. المعدة واحدة في القايمة، والست نسخ بتتبدل من هنا.
 */
export default function SeasonalItemHeader(item: Props) {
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
  });
