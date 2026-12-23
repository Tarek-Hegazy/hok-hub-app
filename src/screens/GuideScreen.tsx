// src/screens/GuideScreen.tsx
//
// شاشة «الدليل»: كارت لكل موضوع — البوسز، دليل المبتدئين، هيروز تبدأ بيهم.
// المحتوى من ملف JSON في الريبو (بيتحدّث من غير build)، والصور من أصول اللعبة
// الرسمية المدمجة مع التطبيق. الشكل نفس لغة التطبيق: هيرلاين ذهبي، راديوس
// الكارت، والخط Cairo، وكل الألوان من الثيم (دارك ولايت).

import React, { useMemo } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import { useGuideContent } from "../hooks/useGuideContent";
import { GUIDE_HERO_ART, GuideCard, artForCard } from "../lib/guideContent";
import { isolateNumbers } from "../lib/patchNotes";

const BAND_HEIGHT = 132;

/** الأرقام والوقت (10:00) بيتعزلوا LTR، وإلا بيتقلبوا في النص العربي. */
const LRI = "\u2066";
const PDI = "\u2069";
function isolate(text: string): string {
  return isolateNumbers(text.replace(/\d{1,2}:\d{2}/g, (match) => `${LRI}${match}${PDI}`));
}

function GuideCardView({ card }: { card: GuideCard }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isHeroes = card.key === "heroes";

  return (
    <View style={styles.card}>
      <View style={styles.band}>
        {isHeroes ? (
          <>
            <View style={styles.heroGlow} />
            <View style={styles.portraits}>
              {GUIDE_HERO_ART.map((source, index) => (
                <Image
                  key={`hero-art-${index}`}
                  source={source}
                  style={[styles.portrait, index === 0 ? styles.portraitFirst : null]}
                  resizeMode="cover"
                />
              ))}
            </View>
          </>
        ) : (
          <Image source={artForCard(card)} style={styles.bandImage} resizeMode="cover" />
        )}
        <LinearGradient
          pointerEvents="none"
          colors={["transparent", theme.card]}
          locations={[0.55, 1]}
          style={styles.scrim}
        />
        <View style={styles.badge}>
          <Ionicons
            name={isHeroes ? "people-outline" : card.key === "bosses" ? "flame-outline" : "map-outline"}
            size={17}
            color={theme.primary}
          />
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.textBlock}>
          {card.kicker ? <Text style={styles.kicker}>{isolate(card.kicker)}</Text> : null}
          <Text style={styles.title}>{card.title}</Text>
          {card.line ? <Text style={styles.line}>{isolate(card.line)}</Text> : null}
        </View>
      </View>

      <View style={styles.foot}>
        {card.meta ? <Text style={styles.meta}>{card.meta}</Text> : <View />}
        <View style={styles.openRow}>
          <Text style={styles.open}>افتح</Text>
          <Ionicons name="chevron-back" size={12} color={theme.primary} />
        </View>
      </View>
    </View>
  );
}

export default function GuideScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { content } = useGuideContent();

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 15, paddingTop: SPACING.sm, paddingBottom: 40 }}
      >
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.sectionTitleRow}>
              <View style={styles.accent} />
              <Text style={styles.sectionTitle}>استكشف اللعبة</Text>
            </View>
          </View>
          <View style={styles.sectionBody}>
            {content.cards.map((card) => (
              <GuideCardView key={card.key} card={card} />
            ))}
          </View>
        </View>
        <Text style={styles.sourceNote}>الصور من أصول اللعبة الرسمية · النصوص عربية أصلية</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    section: {
      backgroundColor: theme.surface,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
    },
    sectionHead: {
      minHeight: 50,
      paddingHorizontal: 13,
      paddingVertical: 10,
      backgroundColor: theme.surfaceElevated,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionTitleRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
    accent: { width: 4, height: 22, borderRadius: RADIUS.pill, backgroundColor: theme.primary },
    sectionTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.section,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    sectionBody: {
      padding: 11,
      gap: 11,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
      backgroundColor: theme.backgroundSecondary,
    },
    card: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
    },
    band: { height: BAND_HEIGHT, backgroundColor: theme.backgroundSecondary, overflow: "hidden" },
    bandImage: { width: "100%", height: "100%" },
    heroGlow: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: theme.goldWash,
    },
    portraits: {
      position: "absolute",
      top: 20,
      right: 14,
      flexDirection: "row-reverse",
      gap: 10,
    },
    portrait: {
      width: 92,
      height: 92,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surfaceElevated,
    },
    portraitFirst: { borderColor: theme.primary },
    scrim: { ...StyleSheet.absoluteFillObject },
    badge: {
      position: "absolute",
      left: 12,
      bottom: 12,
      width: 34,
      height: 34,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
    },
    body: { paddingHorizontal: 12, paddingTop: 10 },
    textBlock: { alignItems: "flex-end" },
    kicker: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 15.5,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 1,
    },
    line: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 3,
    },
    foot: {
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 10,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    meta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      backgroundColor: theme.goldWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 8,
      paddingVertical: 1,
      writingDirection: "rtl",
      overflow: "hidden",
    },
    openRow: { flexDirection: "row-reverse", alignItems: "center", gap: 2 },
    open: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    sourceNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      lineHeight: 15,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: 10,
    },
  });
