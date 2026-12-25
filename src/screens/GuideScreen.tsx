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
import { LinearGradient } from "expo-linear-gradient";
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
  GUIDE_TYPE_ICON,
  GuideDetail,
  artForGuide,
  isolateGuideText,
  kickerForGuide,
  sectionCountLabel,
} from "../lib/guideContent";

const THUMB = 88;

function GuideRow({ guide, onPress }: { guide: GuideDetail; onPress: () => void }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const kicker = kickerForGuide(guide.id);
  const typeIcon = GUIDE_TYPE_ICON[guide.id];

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.row}>
      <View style={styles.top}>
        <View style={styles.thumb}>
          <Image source={artForGuide(guide.id)} style={styles.thumbImage} resizeMode="cover" />
          {typeIcon ? (
            <>
              <LinearGradient
                colors={theme.scrimDeep}
                locations={[0.3, 0.72, 1]}
                style={StyleSheet.absoluteFillObject}
              />
              <View style={styles.typeBadge}>
                <Ionicons name={typeIcon as never} size={13} color={theme.goldBright} />
              </View>
            </>
          ) : null}
        </View>
        <View style={styles.textBlock}>
          <View style={styles.headRow}>
            <View style={styles.titleBlock}>
              {kicker ? (
                <Text style={styles.kicker} numberOfLines={1}>
                  {isolateGuideText(kicker)}
                </Text>
              ) : null}
              <Text style={styles.title} numberOfLines={2}>
                {isolateGuideText(guide.title)}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="list-outline" size={11} color={theme.textMuted} />
              <Text style={styles.meta} numberOfLines={1}>
                {sectionCountLabel(guide.sections.length)}
              </Text>
            </View>
          </View>
          {guide.subtitle ? (
            <Text style={styles.line} numberOfLines={2}>
              {isolateGuideText(guide.subtitle)}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-back" size={14} color={theme.primary} />
      </View>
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
    list: { gap: 10 },
    row: {
      padding: 11,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    top: { flexDirection: "row-reverse", alignItems: "center", gap: 11 },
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
    // أيقونة نوع الدليل: دايرة زجاجية بحدّ ذهبي في ركن الصورة، بنفس لغة
    // كروت الأدوات — الصورة هي الخلفية، والأيقونة بتقول نوع الدليل.
    typeBadge: {
      position: "absolute",
      left: 5,
      bottom: 5,
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.glass,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldRimStrong,
    },
    textBlock: { flex: 1, gap: 4 },
    // الصف العلوي: العنوان على اليمين، والعدّاد والتصنيف على الشمال.
    headRow: { flexDirection: "row-reverse", alignItems: "flex-end", gap: 8 },
    titleBlock: { flex: 1, alignItems: "flex-end" },
    kicker: {
      fontFamily: APP_FONT.medium,
      fontSize: 9.5,
      color: theme.primary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 15.5,
      lineHeight: 21,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      paddingBottom: 2,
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
      fontSize: 11.5,
      lineHeight: 17,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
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
