// src/components/heroes/HeroStatsSection.tsx
//
// «الستات» في تاب «نظرة عامة»: ستات البطل الأساسية (المستوى ١، من غير أركان
// ولا معدات) من عمود heroes.base_stats.
//
// القسم ظاهر على طول مش أكورديون (قرار طارق، ٢٤ ديسمبر). وكل رقم هنا جاي من
// الداتا: نسبة تقليل الضرر بتتاخد من الحقل نفسه اللي جاي مع الستات، ومفيش أي
// حساب مخترع. لو البطل مالوش ستات منشورة أو العمود لسه فاضي، بنقولها بصراحة
// بدل ما نعرض أصفار.

import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { readHeroBaseStats, HeroStatRow } from "../../lib/heroBaseStats";

interface Props {
  baseStats: unknown;
}

/** أيقونة ولون لكل عائلة سمة — كلهم من توكنات الثيم، فاللايت بيشتغل لوحده. */
function statLook(
  theme: ThemeColors,
  key: string,
): { icon: keyof typeof Ionicons.glyphMap; color: string } {
  switch (key) {
    case "maxHp":
      return { icon: "heart-outline", color: theme.success };
    case "resource":
      return { icon: "water-outline", color: theme.info };
    case "physicalAttack":
      return { icon: "hammer-outline", color: theme.warning };
    case "magicAttack":
      return { icon: "sparkles-outline", color: theme.info };
    case "physicalArmor":
      return { icon: "shield-outline", color: theme.warning };
    case "magicDefense":
      return { icon: "shield-half-outline", color: theme.info };
    case "movementSpeed":
      return { icon: "walk-outline", color: theme.primary };
    case "hpRegen5s":
      return { icon: "medkit-outline", color: theme.success };
    case "resourceRegen":
      return { icon: "refresh-outline", color: theme.info };
    case "attackSpeed":
      return { icon: "flash-outline", color: theme.primary };
    case "critDamage":
      return { icon: "trending-up-outline", color: theme.primary };
    default:
      return { icon: "ellipse-outline", color: theme.textSecondary };
  }
}

const formatValue = (row: HeroStatRow) => (row.percent ? `${row.base}%` : String(row.base));

export default function HeroStatsSection({ baseStats }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const result = useMemo(() => readHeroBaseStats(baseStats), [baseStats]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>الستات</Text>
        <Text style={styles.subtitle}>المستوى 1، من غير أركان ولا معدات</Text>
      </View>

      {result.state === "ok" ? (
        <>
          <View style={styles.rows}>
            {result.stats.rows.map((row) => {
              const look = statLook(theme, row.key);
              return (
                <View key={row.key} style={styles.row}>
                  <Ionicons name={look.icon} size={17} color={look.color} />
                  <Text style={styles.label} numberOfLines={1}>
                    {row.key === "resource" && result.stats.resourceName
                      ? `أقصى ${result.stats.resourceName}`
                      : row.label}
                  </Text>
                  <View style={styles.values}>
                    {row.reductionPct !== null && row.reductionPct !== undefined ? (
                      <Text style={styles.reduction}>{`تقليل ${row.reductionPct}%`}</Text>
                    ) : null}
                    <Text style={[styles.value, { color: look.color }]}>{formatValue(row)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
          {result.stats.attackRange ? (
            <Text style={styles.footnote}>{`مدى الهجوم: ${result.stats.attackRange}`}</Text>
          ) : null}
        </>
      ) : (
        <View style={styles.emptyBox}>
          <Ionicons name="information-circle-outline" size={18} color={theme.textMuted} />
          <Text style={styles.emptyText}>
            {result.state === "no_published"
              ? "لا توجد إحصائيات أساسية منشورة لهذا البطل، فلا توجد أرقام نعرضها."
              : "إحصائيات البطل الأساسية لم تُحمَّل بعد، وستظهر بمجرد وصولها."}
          </Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginTop: SPACING.lg,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.md,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.lg,
    },
    header: { marginBottom: SPACING.sm },
    title: {
      color: theme.primary,
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      color: theme.textMuted,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    rows: { gap: 2 },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      paddingVertical: 7,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.border,
    },
    label: {
      flex: 1,
      color: theme.textPrimary,
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.label + 0.5,
      textAlign: "right",
      writingDirection: "rtl",
    },
    values: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    value: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body + 1,
      writingDirection: "ltr",
    },
    reduction: {
      color: theme.textMuted,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      writingDirection: "rtl",
    },
    footnote: {
      color: theme.textMuted,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.sm,
    },
    emptyBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      paddingVertical: SPACING.sm,
    },
    emptyText: {
      flex: 1,
      color: theme.textSecondary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 19,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
