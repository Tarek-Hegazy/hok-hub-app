// src/screens/GuideScreen.tsx
//
// شاشة «دليل اللاعب»: كارت لكل دليل — البوسز، دليل المبتدئين، هيروز تبدأ بيهم،
// ونصايح المحترفين لما ينزل. الكروت على خلفية الشاشة مباشرة (مفيش صندوق حواليهم)
// وكل كارت صف مدمج: صورة مربعة + العنوان + سطر الأقسام + الوصف كامل تحته،
// عشان التلاتة يبانوا من غير سكرول.
//
// المحتوى من ملف JSON في الريبو (بيتحدّث من غير build)، والصور من أصول اللعبة
// الرسمية المدمجة مع التطبيق. كل الألوان من الثيم (دارك ولايت).

import React, { useMemo } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { BORDER, RADIUS } from "../theme/layout";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import { useGuideContent } from "../hooks/useGuideContent";
import {
  GuideDetail,
  artForGuide,
  isolateGuideText,
  kickerForGuide,
  sectionCountLabel,
} from "../lib/guideContent";

const THUMB = 132;

function GuideRow({ guide, onPress }: { guide: GuideDetail; onPress: () => void }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const kicker = kickerForGuide(guide.id);

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.row}>
      <View style={styles.top}>
        <View style={styles.thumb}>
          <Image source={artForGuide(guide.id)} style={styles.thumbImage} resizeMode="cover" />
        </View>
        <View style={styles.textBlock}>
          {kicker ? <Text style={styles.kicker}>{isolateGuideText(kicker)}</Text> : null}
          <Text style={styles.title}>{isolateGuideText(guide.title)}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="list-outline" size={11} color={theme.textMuted} />
            <Text style={styles.meta}>{sectionCountLabel(guide.sections.length)}</Text>
          </View>
        </View>
        <Ionicons name="chevron-back" size={15} color={theme.primary} style={styles.chevron} />
      </View>
      {guide.subtitle ? (
        <Text style={styles.line}>{isolateGuideText(guide.subtitle)}</Text>
      ) : null}
    </TouchableOpacity>
  );
}

export default function GuideScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { content } = useGuideContent();
  const navigation = useNavigation<AppNavigationProp>();

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 15,
          paddingTop: 10,
          paddingBottom: 40,
        }}
      >
        <View style={styles.list}>
          {content.guides.map((guide) => (
            <GuideRow
              key={guide.id}
              guide={guide}
              onPress={() => navigation.navigate("GuideDetail", { guideId: guide.id })}
            />
          ))}
        </View>
        <Text style={styles.sourceNote}>الصور من أصول اللعبة الرسمية · النصوص عربية أصلية</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    list: { gap: 12 },
    row: {
      padding: 12,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    top: { flexDirection: "row-reverse", alignItems: "center", gap: 13 },
    thumb: {
      width: THUMB,
      height: THUMB,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      overflow: "hidden",
      backgroundColor: theme.backgroundSecondary,
    },
    thumbImage: { width: "100%", height: "100%" },
    textBlock: { flex: 1, alignItems: "flex-end" },
    chevron: { marginRight: "auto" },
    kicker: {
      fontFamily: APP_FONT.medium,
      fontSize: 10,
      color: theme.primary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 17,
      lineHeight: 26,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      marginTop: 6,
    },
    meta: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    line: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 19,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 9,
    },
    sourceNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      lineHeight: 15,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: 14,
    },
  });
