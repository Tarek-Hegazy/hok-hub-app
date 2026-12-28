// src/screens/counter/CounterResultsScreen.tsx
//
// «المواجهات» — النتيجة: بلوك «أفضل اختيار لكل مسار» (صف لكل مسار) وبلوك
// «متختارش»، والنقط الخمسة في كل صف = كام بطل من تشكيلة الخصم عنده علاقة
// مسجّلة مع البطل ده (عشان الداتا تفضل ظاهرة زي ما هي، مش رقم مخفي).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { stripSourceNames } from "../../lib/sourceNames";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";

import { AppNavigationProp, RootStackParamList } from "../../navigation/types";
import { RootState } from "../../store/store";
import { useTheme } from "../../context/ThemeContext";
import HeroName from "../../components/heroes/HeroName";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { RADIUS, SPACING, MIN_TOUCH_TARGET } from "../../theme/layout";
import ScreenContainer from "../../components/shared/ScreenContainer";
import ShareFloatingButton from "../../components/share/ShareFloatingButton";
import SharePosterModal from "../../share/SharePosterModal";
import { useSharePoster } from "../../share/useSharePoster";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import {
  COUNTER_LANES,
  MatchupRow,
  bestPerLane,
  countWithoutEvidence,
  heroLane,
  heroName,
  heroRole,
  scoreHeroes,
  worstHeroes,
  arabicDigits,
  fetchMatchupHeroes,
} from "../../lib/heroMatchups";
import { Hero } from "../../store/slices/heroesSlice";

type ResultsRoute = RouteProp<RootStackParamList, "CounterResults">;

export default function CounterResultsScreen() {
  // مشاركة نتيجة الكونتر كبوستر (الزرار مخفي ورا فلاج المشاركة).
  const share = useSharePoster({
    title: "كونتر التيم",
    subtitle: "نتيجة كونتر التيم من هوك هاب",
    tagline: "جرّب كونتر التيم من تطبيق هوك هاب",
  });
  const navigation = useNavigation<AppNavigationProp>();
  const route = useRoute<ResultsRoute>();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const heroes = useSelector((state: RootState) => state.heroes.data);
  const routeHeroIds = route.params?.heroIds;
  const heroIds = useMemo(() => routeHeroIds ?? [], [routeHeroIds]);

  const lineup = useMemo(() => {
    const byId = new Map(heroes.map((hero) => [String(hero.id), hero] as const));
    return heroIds
      .map((id) => byId.get(String(id)))
      .filter((hero): hero is NonNullable<typeof hero> => Boolean(hero));
  }, [heroes, heroIds]);

  // أعمدة المواجهات مش في قايمة الأبطال المحفوظة في الستور، فبنجيبها هنا.
  const [matchupHeroes, setMatchupHeroes] = useState<Hero[] | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchMatchupHeroes().then((list) => {
      if (alive) setMatchupHeroes(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const scorePool = useMemo(
    () => (matchupHeroes && matchupHeroes.length > 0 ? matchupHeroes : heroes),
    [matchupHeroes, heroes],
  );
  const rows = useMemo(() => scoreHeroes(scorePool, lineup), [scorePool, lineup]);
  const perLane = useMemo(() => bestPerLane(rows), [rows]);
  const avoid = useMemo(() => worstHeroes(rows, 3), [rows]);
  const withoutEvidence = useMemo(() => countWithoutEvidence(rows), [rows]);

  const laneLabel = useCallback((laneKey: string) => {
    return COUNTER_LANES.find((lane) => lane.key === laneKey)?.label ?? laneKey;
  }, []);

  const reasonFor = useCallback((row: MatchupRow, good: boolean) => {
    if (good) {
      const names = row.beats.map((hero) => heroName(hero));
      let text = "";
      if (names.length === 1) text = `بيغلب ${names[0]}`;
      else if (names.length === 2) text = `بيغلب ${names[0]} و${names[1]}`;
      else text = `بيغلب ${arabicDigits(names.length)} من اختيارك`;
      if (row.loses.length > 0) text += `، بس ${heroName(row.loses[0])} بيغلبه`;
      return text;
    }
    const names = row.loses.map((hero) => heroName(hero));
    if (names.length === 1) return `${names[0]} بيغلبه`;
    if (names.length === 2) return `${names[0]} و${names[1]} بيغلبوه`;
    return `بيخسر قدام ${arabicDigits(names.length)} من اختيارك`;
  }, []);

  // صف واحد مفتوح في المرة. المفتاح بيشمل القسم (ترشيح/تجنّب) عشان نفس البطل
  // مايتفتحش في الاتنين مع بعض.
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  /**
   * سبب العلاقة بين بطل مرشّح وبطل من اختيارك: السبب مخزّن على صاحب العلاقة
   * في matchupReasons — بنجرّبه على الاتجاهين لأن العلاقة ممكن تكون مسجّلة من
   * طرف واحد بس.
   */
  const reasonBetween = useCallback((a: Hero, b: Hero) => {
    // حارس الرندر: جملة فيها اسم مصدر بتتشال قبل العرض.
    return stripSourceNames(
      a.matchupReasons?.[String(b.id)]?.ar ?? b.matchupReasons?.[String(a.id)]?.ar ?? "",
    );
  }, []);

  const dots = (evidence: number, bad: boolean) => (
    <View style={[styles.dots, bad && styles.dotsBad]}>
      {Array.from({ length: lineup.length }).map((_, index) => (
        <View
          key={index}
          style={[styles.dot, index < evidence && (bad ? styles.dotOnBad : styles.dotOn)]}
        />
      ))}
    </View>
  );

  return (
    <ScreenContainer withImage bare>
      <CustomHeader
        title="كونتر التيم"
        flush
        canGoBack
        rightIcon="create-outline"
        onRightIconPress={() => navigation.goBack()}
      />
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + MIN_TOUCH_TARGET + SPACING.md },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.lineup}>
            <View style={styles.lineupLabel}>
              <Text style={styles.lineupTitle}>تيم الخصم</Text>
              <Text style={styles.lineupSub}>{arabicDigits(COUNTER_LANES.length)} مسارات</Text>
            </View>
            <View style={styles.lineupAvatars}>
              {lineup.map((hero) => (
                <ImageWithFallback
                  key={String(hero.id)}
                  uri={hero.image_url ?? hero.full_image_url}
                  style={styles.lineupAvatar}
                />
              ))}
            </View>
          </View>

          {matchupHeroes === null ? (
            <View style={styles.loading}>
              <ActivityIndicator color={theme.primary} />
            </View>
          ) : (
            <>
              <View style={styles.sectionHead}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.mark} />
                  <Text style={styles.sectionTitle}>أفضل اختيار لكل مسار</Text>
                </View>
                <Text style={styles.sectionCount}>{arabicDigits(COUNTER_LANES.length)} مسارات</Text>
              </View>

              {perLane.map(({ laneKey, row, basis }) => {
                if (!row) {
                  return (
                    <View key={laneKey} style={styles.row}>
                      <View style={styles.rowText}>
                        <View style={styles.rowTitle}>
                          <Text style={styles.rowName}>{laneLabel(laneKey)}</Text>
                        </View>
                        <Text style={styles.rowWhy}>مفيش بيانات كافية للمسار ده</Text>
                      </View>
                    </View>
                  );
                }
                const pairs = row.beats;
                const key = `good-${row.hero.id}`;
                const expanded = expandedKey === key;
                const canExpand = basis !== "recommendation" && pairs.length > 0;
                return (
                  <View key={laneKey} style={styles.row}>
                    <TouchableOpacity
                      activeOpacity={canExpand ? 0.7 : 1}
                      disabled={!canExpand}
                      onPress={() => setExpandedKey(expanded ? null : key)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        canExpand
                          ? `${heroName(row.hero)} — ${expanded ? "اقفل أسباب الترشيح" : "اعرض كل أسباب الترشيح"}`
                          : heroName(row.hero)
                      }
                    >
                      <View style={styles.rowTop}>
                        <ImageWithFallback
                          uri={row.hero.image_url ?? row.hero.full_image_url}
                          style={styles.rowAvatar}
                        />
                        <View style={styles.rowText}>
                          <View style={styles.rowTitle}>
                            <HeroName
                              hero={row.hero}
                              style={styles.rowName}
                              enStyle={styles.rowNameEn}
                            />
                            <View style={styles.laneChip}>
                              <Text style={styles.laneChipText}>{laneLabel(laneKey)}</Text>
                            </View>
                            <Text style={styles.rowMeta}>{heroRole(row.hero)}</Text>
                          </View>
                          <Text style={styles.rowWhy} numberOfLines={1}>
                            {basis === "recommendation"
                              ? "ترشيح على المسار (تير ونسبة فوز) — لا توجد مواجهة مسجّلة بينه وبين اختيارك"
                              : reasonFor(row, true)}
                          </Text>
                          {canExpand && !expanded ? (
                            <View style={styles.moreRow}>
                              <Text style={styles.moreText}>اضغط للمزيد</Text>
                              <Ionicons name="chevron-down" size={12} color={theme.primary} />
                            </View>
                          ) : null}
                          {expanded ? (
                            <View style={styles.detailBox}>
                              {pairs.map((enemy) => {
                                const why = reasonBetween(row.hero, enemy);
                                return (
                                  <Text key={String(enemy.id)} style={styles.detailLine}>
                                    <Text style={styles.detailKey}>{heroName(enemy)}: </Text>
                                    {why || "مفيش سبب مسجّل للعلاقة دي"}
                                  </Text>
                                );
                              })}
                              <View style={styles.moreRow}>
                                <Text style={styles.moreText}>اقفل</Text>
                                <Ionicons name="chevron-up" size={12} color={theme.primary} />
                              </View>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </TouchableOpacity>
                    {dots(row.evidence, false)}
                  </View>
                );
              })}

              <View style={styles.sectionHead}>
                <View style={styles.sectionTitleRow}>
                  <View style={[styles.mark, styles.markBad]} />
                  <Text style={styles.sectionTitle}>متختارش</Text>
                </View>
                <Text style={styles.sectionCount}>{arabicDigits(avoid.length)} أبطال</Text>
              </View>

              {avoid.map((row) => {
                const pairs = row.loses;
                const key = `bad-${row.hero.id}`;
                const expanded = expandedKey === key;
                const canExpand = pairs.length > 0;
                return (
                  <View key={String(row.hero.id)} style={[styles.row, styles.rowBad]}>
                    <TouchableOpacity
                      activeOpacity={canExpand ? 0.7 : 1}
                      disabled={!canExpand}
                      onPress={() => setExpandedKey(expanded ? null : key)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        canExpand
                          ? `${heroName(row.hero)} — ${expanded ? "اقفل أسباب التجنّب" : "اعرض كل أسباب التجنّب"}`
                          : heroName(row.hero)
                      }
                    >
                      <View style={styles.rowTop}>
                        <ImageWithFallback
                          uri={row.hero.image_url ?? row.hero.full_image_url}
                          style={styles.rowAvatar}
                        />
                        <View style={styles.rowText}>
                          <View style={styles.rowTitle}>
                            <HeroName
                              hero={row.hero}
                              style={styles.rowName}
                              enStyle={styles.rowNameEn}
                            />
                            <Text style={styles.rowMeta}>
                              {heroRole(row.hero)} · {heroLane(row.hero)}
                            </Text>
                          </View>
                          <Text style={styles.rowWhy} numberOfLines={1}>
                            {reasonFor(row, false)}
                          </Text>
                          {canExpand && !expanded ? (
                            <View style={styles.moreRow}>
                              <Text style={styles.moreText}>اضغط للمزيد</Text>
                              <Ionicons name="chevron-down" size={12} color={theme.primary} />
                            </View>
                          ) : null}
                          {expanded ? (
                            <View style={styles.detailBox}>
                              {pairs.map((enemy) => {
                                const why = reasonBetween(row.hero, enemy);
                                return (
                                  <Text key={String(enemy.id)} style={styles.detailLine}>
                                    <Text style={styles.detailKey}>{heroName(enemy)}: </Text>
                                    {why || "مفيش سبب مسجّل للعلاقة دي"}
                                  </Text>
                                );
                              })}
                              <View style={styles.moreRow}>
                                <Text style={styles.moreText}>اقفل</Text>
                                <Ionicons name="chevron-up" size={12} color={theme.primary} />
                              </View>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </TouchableOpacity>
                    {dots(row.evidence, true)}
                  </View>
                );
              })}
            </>
          )}

          <Text style={styles.note}>
            الترتيب على قد البيانات اللي عندنا: {arabicDigits(withoutEvidence)} بطل مالهومش أي علاقة
            مسجّلة باختيارك، فمش ظاهرين هنا. النقط الخمسة = كام بطل من اختيارك عنده علاقة مسجّلة معاه.
          </Text>
        </ScrollView>
      </View>
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />

      <View style={[styles.bottom, { paddingBottom: insets.bottom + SPACING.xs }]}>
        <TouchableOpacity
          style={styles.again}
          onPress={() => navigation.goBack()}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Ionicons name="refresh-outline" size={16} color={theme.primary} />
          <Text style={styles.againText}>اختار فريق تاني</Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.xs },
    lineup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.md,
    },
    lineupLabel: { alignItems: "flex-end" },
    lineupTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    lineupSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 16,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    lineupAvatars: { flexDirection: "row-reverse", gap: 6, alignItems: "center" },
    lineupAvatar: {
      width: 46,
      height: 46,
      borderRadius: 23,
      borderWidth: 1.5,
      borderColor: theme.goldRim,
    },
    sectionHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: SPACING.lg,
      marginBottom: SPACING.sm,
    },
    sectionTitleRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    mark: { width: 3, height: 16, borderRadius: 2, backgroundColor: theme.primary },
    markBad: { backgroundColor: theme.error },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 15,
      lineHeight: 22,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sectionCount: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    // الكارت عمود من سطرين: الاسم والكلام فوق، وشريط النقط لوحده تحت على الطرف
    // — كان في نص الصف وبيلخبط النص.
    row: {
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      borderRadius: RADIUS.md,
      paddingVertical: 9,
      paddingHorizontal: 10,
      marginBottom: SPACING.sm,
    },
    rowTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    rowBad: { borderColor: theme.errorBorder },
    rowAvatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      borderWidth: 1.5,
      borderColor: theme.border,
    },
    rowText: { flex: 1, minWidth: 0 },
    rowTitle: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    rowNameEn: { fontSize: 10 },
    rowName: {
      fontFamily: APP_FONT.bold,
      fontSize: 13.5,
      lineHeight: 20,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: 10.5,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    laneChip: {
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    laneChipText: {
      fontFamily: APP_FONT.medium,
      fontSize: 9.5,
      lineHeight: 13,
      color: theme.primary,
      writingDirection: "rtl",
    },
    moreRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      marginTop: 3,
    },
    moreText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption - 1,
      color: theme.primary,
      writingDirection: "rtl",
    },
    detailBox: {
      marginTop: 5,
      paddingTop: 5,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.goldHairline,
      alignSelf: "stretch",
    },
    detailLine: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: TYPE.caption * 1.6,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    detailKey: {
      fontFamily: APP_FONT.semibold,
      color: theme.textPrimary,
    },
    rowWhy: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 17,
      color: theme.textBody,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 1,
    },
    loading: {
      paddingVertical: SPACING.huge,
      alignItems: "center",
      justifyContent: "center",
    },
    dots: {
      flexDirection: "row-reverse",
      gap: 2,
      alignItems: "center",
      alignSelf: "flex-start",
      marginTop: 5,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 6,
      paddingVertical: 3,
    },
    dotsBad: { backgroundColor: theme.errorWash, borderColor: theme.errorBorder },
    dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: theme.border },
    dotOn: { backgroundColor: theme.primary },
    dotOnBad: { backgroundColor: theme.error },
    note: {
      marginTop: SPACING.sm,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 17,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    bottom: {
      position: "absolute",
      right: 0,
      left: 0,
      bottom: 0,
      paddingTop: SPACING.xs,
      paddingHorizontal: SPACING.lg,
      backgroundColor: theme.backgroundSecondary,
      borderTopWidth: 1,
      borderTopColor: theme.goldHairline,
    },
    again: {
      height: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.goldRim,
      backgroundColor: theme.goldWash,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    againText: {
      fontFamily: APP_FONT.bold,
      fontSize: 13.5,
      color: theme.primary,
      writingDirection: "rtl",
    },
  });
