// src/screens/HeroGuideScreen.tsx
//
// صفحة بطل من دليل «أبطال تبدأ بيهم»: بانر بصورة البطل، اسمه، المسار والصعوبة
// كشرارات، وتحتهم عناصره الخمسة (دوره، ليه سهل، كومبو، أخطاء، بديل) بأيقونات.
// كل النصوص من ملف الدليل نفسه.

import React, { useMemo } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRoute } from "@react-navigation/native";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import { useGuideContent } from "../hooks/useGuideContent";
import { guideById, heroArt, isolateGuideText } from "../lib/guideContent";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function iconForLabel(label: string): IconName {
  if (/دوره|دورك/.test(label)) return "shield-outline";
  if (/ليه سهل/.test(label)) return "sparkles-outline";
  if (/كومبو/.test(label)) return "link-outline";
  if (/أخطاء/.test(label)) return "alert-circle-outline";
  if (/بديل/.test(label)) return "swap-horizontal-outline";
  return "ellipse-outline";
}

export default function HeroGuideScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { content } = useGuideContent();
  const route = useRoute();
  const params = (route.params as { guideId?: string; heroId?: string } | undefined) ?? {};
  const guide = guideById(content, params.guideId ?? "");
  const hero = guide?.sections.find((section) => section.id === params.heroId) ?? null;

  if (!hero) {
    return (
      <ScreenContainer edges={["left", "right", "bottom"]}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>هذا البطل غير موجود في الدليل.</Text>
        </View>
      </ScreenContainer>
    );
  }

  const art = heroArt(hero.id);
  const [role, difficulty] = hero.badge.split("·").map((part) => part.trim());

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 15, paddingTop: SPACING.sm, paddingBottom: 40 }}
      >
        <View style={styles.card}>
          <View style={styles.banner}>
            {art ? <Image source={art} style={styles.image} resizeMode="cover" /> : null}
            <LinearGradient
              pointerEvents="none"
              colors={[theme.card + "00", theme.card]}
              locations={[0.4, 1]}
              style={styles.scrim}
            />
          </View>
          <View style={styles.head}>
            <Text style={styles.name}>{hero.title}</Text>
            <View style={styles.chips}>
              {role ? (
                <View style={styles.chip}>
                  <Ionicons name="map-outline" size={12} color={theme.primary} />
                  <Text style={styles.chipText}>{isolateGuideText(role)}</Text>
                </View>
              ) : null}
              {difficulty ? (
                <View style={styles.chip}>
                  <Ionicons name="speedometer-outline" size={12} color={theme.primary} />
                  <Text style={styles.chipText}>{isolateGuideText(difficulty)}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.body}>
            {hero.items.map((item, index) => (
              <View
                key={`${hero.id}-${index}`}
                style={[styles.item, index === 0 ? styles.itemFirst : null]}
              >
                <View style={styles.itemIcon}>
                  <Ionicons name={iconForLabel(item.label)} size={13} color={theme.primary} />
                </View>
                <View style={styles.itemTextBlock}>
                  {item.label ? (
                    <Text style={styles.itemLabel}>{isolateGuideText(item.label)}</Text>
                  ) : null}
                  {item.text ? (
                    <Text style={styles.itemText}>{isolateGuideText(item.text)}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
    emptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "center",
    },
    card: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      overflow: "hidden",
    },
    banner: { height: 196, backgroundColor: theme.backgroundSecondary },
    image: { width: "100%", height: "100%" },
    scrim: { ...StyleSheet.absoluteFillObject },
    head: { paddingHorizontal: 13, paddingBottom: 13, marginTop: -14 },
    name: {
      fontFamily: APP_FONT.bold,
      fontSize: 23,
      lineHeight: 32,
      color: theme.textPrimary,
      writingDirection: "ltr",
      textAlign: "right",
    },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginTop: 8 },
    chip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
    },
    chipText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    body: {
      paddingHorizontal: 12,
      paddingBottom: 12,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
      backgroundColor: theme.backgroundSecondary,
    },
    item: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 8,
      paddingTop: 11,
      marginTop: 11,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
    },
    itemFirst: { borderTopWidth: 0, marginTop: 0, paddingTop: 12 },
    itemIcon: {
      width: 22,
      height: 22,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    itemTextBlock: { flex: 1, alignItems: "flex-end" },
    itemLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    itemText: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 2,
    },
  });
