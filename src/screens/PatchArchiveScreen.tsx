// src/screens/PatchArchiveScreen.tsx
//
// «أرشيف الباتشات» — كل المواسم اللي في `public/data/patch-notes`، الأحدث الأول.
//
// الشاشة مابتقرأش أي حاجة من الكود غير قايمة المواسم: موسم جديد = ملفين + سطر
// في seasons.json على الموقع، والشاشة بتظهره لوحدها (نفس usePatchNotes اللي
// شاشة التحديثات بتستخدمه، بنفس الكاش والنسخة المدمجة أوفلاين).
//
// التفاصيل جوه كل موسم هي نفس مكوّن `PatchSeasonHeroes` المستخدم في التحديثات،
// فمفيش نسخة تانية من نفس العرض.

import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../theme/layout";
import ScreenContainer from "../components/shared/ScreenContainer";
import CustomHeader from "../components/shared/CustomHeader";
import PatchSeasonHeroes from "../components/patch/PatchSeasonHeroes";
import { patchSourceNote } from "../components/patch/PatchChangeCard";
import { usePatchNotes } from "../hooks/usePatchNotes";
import { changeCountLabel, heroCountLabel, totalChanges } from "../lib/patchNotes";
import { formatDate } from "../lib/format";
import { arabicDigits } from "../lib/heroMatchups";

export default function PatchArchiveScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { seasons, loading } = usePatchNotes();

  return (
    <ScreenContainer bare>
      <CustomHeader title="أرشيف الباتشات" canGoBack />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.lead}>
          {loading
            ? "بنجيب آخر نسخة من الموقع…"
            : `${arabicDigits(seasons.length)} موسم في الأرشيف، الأحدث الأول.`}
        </Text>

        {seasons.map((season, index) => {
          const published = season.publishedAt ? new Date(season.publishedAt) : null;
          const title =
            published && !Number.isNaN(published.getTime())
              ? `تحديث ${formatDate(published)}`
              : season.seasonName || "تحديث جديد";
          const counts = [
            heroCountLabel(season.heroes.length),
            changeCountLabel(totalChanges(season)),
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <View key={`season-${season.season ?? index}`} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.cardTitles}>
                  <Text style={styles.cardTitle}>{title}</Text>
                  {season.seasonName ? (
                    <Text style={styles.cardSub}>{season.seasonName}</Text>
                  ) : null}
                </View>
                <Text style={styles.countChip}>{counts}</Text>
              </View>
              <View style={styles.cardBody}>
                <PatchSeasonHeroes season={season} />
              </View>
            </View>
          );
        })}

        <Text style={styles.sourceNote}>{patchSourceNote}</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: SPACING.md + 2,
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.xxxl,
      gap: SPACING.md,
    },
    lead: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    cardHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: SPACING.sm,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    cardTitles: { flex: 1, alignItems: "flex-end" },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cardSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    countChip: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    cardBody: { paddingHorizontal: SPACING.xs },
    sourceNote: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 18,
    },
  });
