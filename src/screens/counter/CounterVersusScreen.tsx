// src/screens/counter/CounterVersusScreen.tsx
//
// وضع «فريقين»: تشكيلتك قدام تشكيلة الخصم. الشاشة بتقول مين مرجّح وليه،
// من العلاقات المسجّلة بين الأبطال ومن شركاء الأبطال (partnerHeroIds).
// مفيش نسبة فوز هنا خالص: مفيش نتايج ماتشات في الداتا، فالرقم مرجّح مش توقّع.

import React, { useEffect, useMemo, useState } from "react";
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
import { Hero } from "../../store/slices/heroesSlice";
import {
  COUNTER_LANES,
  arabicDigits,
  fetchMatchupHeroes,
  teamVerdict,
} from "../../lib/heroMatchups";

type VersusRoute = RouteProp<RootStackParamList, "CounterVersus">;

/**
 * الفارق بالكلام بدل رقم سالب: «−٢» كان بيتقري «٢−» في العربي لأن علامة
 * الطرح محايدة في سطر من اليمين للشمال. (24 ديسمبر)
 */
function gapPhrase(gap: number): string {
  const n = Math.abs(gap);
  if (n === 1) return "بفارق نقطة";
  if (n === 2) return "بفارق نقطتين";
  if (n >= 3 && n <= 10) return `بفارق ${arabicDigits(n)} نقاط`;
  return `بفارق ${arabicDigits(n)} نقطة`;
}

/** عزل LTR: من غيره «+2» بيتقري «2+» جوه سطر عربي. */
const ltr = (text: string) => `\u2066${text}\u2069`;

function signed(value: number): string {
  if (value > 0) return ltr(`+${arabicDigits(value)}`);
  if (value < 0) return ltr(`−${arabicDigits(Math.abs(value))}`);
  return arabicDigits(0);
}

export default function CounterVersusScreen() {
  // مشاركة النتيجة كبوستر (الزرار مخفي ورا فلاج المشاركة).
  const share = useSharePoster({
    title: "المواجهة",
    subtitle: "نتيجة المواجهة من هوك هاب",
    tagline: "جرّب المواجهة من تطبيق هوك هاب",
  });
  const navigation = useNavigation<AppNavigationProp>();
  const route = useRoute<VersusRoute>();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const heroes = useSelector((state: RootState) => state.heroes.data);
  const myIds = route.params?.myIds ?? [];
  const enemyIds = route.params?.enemyIds ?? [];

  const [pool, setPool] = useState<Hero[] | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchMatchupHeroes().then((list) => {
      if (alive) setPool(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const teamFor = (ids: string[]): Hero[] => {
    const source = pool && pool.length > 0 ? pool : heroes;
    const byId = new Map(source.map((hero) => [String(hero.id), hero] as const));
    const imageById = new Map(heroes.map((hero) => [String(hero.id), hero] as const));
    return ids
      .map((id) => {
        const hero = byId.get(String(id));
        if (!hero) return null;
        const art = imageById.get(String(id));
        return {
          ...hero,
          image_url: hero.image_url ?? art?.image_url ?? null,
          full_image_url: hero.full_image_url ?? art?.full_image_url ?? null,
        } as Hero;
      })
      .filter((hero): hero is Hero => Boolean(hero));
  };

  const mine = useMemo(() => teamFor(myIds), [pool, heroes, myIds]);
  const enemy = useMemo(() => teamFor(enemyIds), [pool, heroes, enemyIds]);
  const verdict = useMemo(() => teamVerdict(mine, enemy), [mine, enemy]);

  const laneLabel = (index: number) => COUNTER_LANES[index]?.label ?? "";

  const strip = (title: string, team: Hero[], tone: "good" | "bad") => (
    <View style={styles.strip}>
      <View style={styles.stripHead}>
        <Text style={styles.stripTitle}>{title}</Text>
        <Text style={styles.stripSub}>{`${arabicDigits(team.length)} مسارات`}</Text>
      </View>
      <View style={styles.stripRow}>
        {team.map((hero, index) => (
          <View key={String(hero.id)} style={styles.stripCell}>
            <ImageWithFallback
              uri={hero.image_url ?? hero.full_image_url}
              style={[
                styles.stripAvatar,
                tone === "bad" ? styles.stripAvatarBad : styles.stripAvatarGood,
              ]}
            />
            <Text style={styles.stripLane} numberOfLines={1}>
              {laneLabel(index)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );

  const maxBar = Math.max(Math.abs(verdict.myTotal), Math.abs(verdict.enemyTotal), 1);
  const bar = (value: number, tone: "good" | "bad") => (
    <View style={styles.barTrack}>
      <View
        style={[
          styles.barFill,
          tone === "bad" ? styles.barFillBad : styles.barFillGood,
          { width: `${Math.max(4, Math.round((Math.abs(value) / maxBar) * 100))}%` },
        ]}
      />
    </View>
  );

  const headline =
    verdict.favoured === "even"
      ? "متعادلين"
      : verdict.favoured === "mine"
        ? "فريقك مرجّح"
        : "الخصم مرجّح";

  const edges = useMemo(() => {
    if (verdict.favoured === "even") return verdict.edges.slice(0, 3);
    const sign = verdict.favoured === "mine" ? 1 : -1;
    return verdict.edges.filter((edge) => Math.sign(edge.score) === sign).slice(0, 3);
  }, [verdict]);

  return (
    <ScreenContainer withImage bare>
      <CustomHeader title="كونتر التيم" canGoBack />
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + SPACING.huge + MIN_TOUCH_TARGET },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {strip("تيمك", mine, "good")}
          <View style={{ height: SPACING.sm }} />
          {strip("الخصم", enemy, "bad")}

          {pool === null ? (
            <View style={styles.loading}>
              <ActivityIndicator color={theme.primary} />
            </View>
          ) : (
            <>
              <View style={styles.verdict}>
                <View style={styles.verdictTop}>
                  <View style={styles.verdictLabel}>
                    <Ionicons name="analytics-outline" size={14} color={theme.primary} />
                    <Text style={styles.verdictLabelText}>مرجّح</Text>
                  </View>
                  <Text style={styles.verdictHeadline}>
                    {headline}
                    {verdict.gap === 0 ? "" : ` ${gapPhrase(verdict.gap)}`}
                  </Text>
                </View>

                <View style={styles.sideRow}>
                  <Text style={styles.sideName}>فريقك</Text>
                  <View style={styles.sideBar}>{bar(verdict.myTotal, "good")}</View>
                  <Text style={styles.sideValue}>{signed(verdict.myTotal)}</Text>
                </View>
                <View style={styles.sideRow}>
                  <Text style={styles.sideName}>الخصم</Text>
                  <View style={styles.sideBar}>{bar(verdict.enemyTotal, "bad")}</View>
                  <Text style={styles.sideValue}>{signed(verdict.enemyTotal)}</Text>
                </View>

                {/* شرح الموديل على الشاشة نفسها — طارق ٢٤ ديسمبر: أي حد لازم
                  يفهم الرقم من غير ما حد يقولله. */}
                <Text style={styles.verdictNote}>
                  كل بطل بياخد 3 لو الطرفين متفقين إنه بيغلبه، و1 لو طرف واحد، وناقص 1 أو 3 لو
                  بيخسر.
                </Text>
                <Text style={styles.verdictNote}>
                  فريقك ناقص الخصم = الفارق. السالب = خسر علاقات أكتر مما كسب. مفيش نسبة فوز —
                  علاقات مسجّلة بس.
                </Text>
              </View>

              <View style={styles.sectionHead}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.mark} />
                  <Text style={styles.sectionTitle}>الصفوف اللي بتفرق</Text>
                </View>
                <Text style={styles.sectionCount}>
                  {`${arabicDigits(verdict.relationCoverage)} من ${arabicDigits(25)} زوج`}
                </Text>
              </View>

              {edges.length === 0 ? (
                <Text style={styles.emptyRow}>مفيش علاقة مسجّلة بين الفريقين في الداتا</Text>
              ) : (
                edges.map((edge) => (
                  <View key={`${edge.mine.id}-${edge.enemy.id}`} style={styles.edgeRow}>
                    <View style={styles.edgeSide}>
                      <ImageWithFallback
                        uri={edge.mine.image_url ?? edge.mine.full_image_url}
                        style={styles.edgeAvatar}
                      />
                      <HeroName
                        hero={edge.mine}
                        style={styles.edgeName}
                        enStyle={styles.edgeNameEn}
                        stacked
                        numberOfLines={1}
                      />
                    </View>
                    <Text style={[styles.edgeScore, edge.score < 0 && styles.edgeScoreBad]}>
                      {signed(edge.score)}
                    </Text>
                    <View style={[styles.edgeSide, styles.edgeSideEnemy]}>
                      <HeroName
                        hero={edge.enemy}
                        style={styles.edgeName}
                        enStyle={styles.edgeNameEn}
                        stacked
                        numberOfLines={1}
                      />
                      <ImageWithFallback
                        uri={edge.enemy.image_url ?? edge.enemy.full_image_url}
                        style={styles.edgeAvatar}
                      />
                    </View>
                  </View>
                ))
              )}

              <View style={styles.sectionHead}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.mark} />
                  <Text style={styles.sectionTitle}>التوافق</Text>
                </View>
                <Text style={styles.sectionCount}>شركاء مسجّلين</Text>
              </View>

              <View style={styles.synergyRow}>
                <Text style={styles.synergyTeam}>فريقك</Text>
                <Text style={styles.synergyValue}>
                  {`${arabicDigits(verdict.myPartnerPairs)} زوج · `}
                  {signed(verdict.mySynergy)}
                </Text>
              </View>
              <View style={styles.synergyRow}>
                <Text style={styles.synergyTeam}>الخصم</Text>
                <Text style={styles.synergyValue}>
                  {`${arabicDigits(verdict.enemyPartnerPairs)} زوج · `}
                  {signed(verdict.enemySynergy)}
                </Text>
              </View>

              <Text style={styles.note}>
                العلاقة بين الأبطال مش دايمًا متطابقة في الاتجاهين، و
                {arabicDigits(verdict.contradictions)} زوج هنا الطرفين قالوا فيهم حاجة متضاربة، فمش
                محسوبين في المرجّح.
              </Text>

              <TouchableOpacity
                style={styles.hook}
                disabled
                accessibilityRole="button"
                accessibilityState={{ disabled: true }}
              >
                <Ionicons name="trophy-outline" size={16} color={theme.textMuted} />
                <Text style={styles.hookText}>مين كسب؟</Text>
              </TouchableOpacity>
              <Text style={styles.hookNote}>
                هيتفتح لما يبقى عندنا نتايج ماتشات نسجّلها — دلوقتي مفيش.
              </Text>
            </>
          )}
        </ScrollView>
        <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
        <SharePosterModal data={share.posterData} onClose={share.closePoster} />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + SPACING.sm }]}>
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
    strip: {
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.md,
    },
    stripHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: SPACING.xs,
    },
    stripTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    stripSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 16,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    stripRow: { flexDirection: "row-reverse", gap: 6 },
    stripCell: { alignItems: "center", flex: 1 },
    stripAvatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5 },
    stripAvatarGood: { borderColor: theme.goldRim },
    stripAvatarBad: { borderColor: theme.error },
    stripLane: {
      fontFamily: APP_FONT.regular,
      fontSize: 9,
      lineHeight: 13,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: 2,
    },
    verdict: {
      marginTop: SPACING.md,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
    },
    verdictTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    verdictLabel: { flexDirection: "row-reverse", alignItems: "center", gap: 5 },
    verdictLabelText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.label,
      lineHeight: 16,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    verdictHeadline: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      lineHeight: 24,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sideRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      marginTop: SPACING.sm,
    },
    sideName: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.label,
      lineHeight: 16,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      width: 44,
    },
    sideBar: { flex: 1 },
    barTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.border,
      overflow: "hidden",
      flexDirection: "row-reverse",
    },
    barFill: { height: 8, borderRadius: 4 },
    barFillGood: { backgroundColor: theme.primary },
    barFillBad: { backgroundColor: theme.error },
    sideValue: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.textPrimary,
      textAlign: "left",
      writingDirection: "ltr",
      width: 38,
    },
    verdictNote: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.sm,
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
      lineHeight: 16,
      color: theme.textMuted,
      textAlign: "left",
      writingDirection: "rtl",
    },
    emptyRow: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      paddingVertical: SPACING.md,
    },
    edgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.xs,
      paddingHorizontal: SPACING.sm,
      marginBottom: SPACING.xs,
    },
    edgeSide: { flexDirection: "row-reverse", alignItems: "center", gap: 6, flex: 1 },
    edgeSideEnemy: { justifyContent: "flex-start" },
    edgeAvatar: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: theme.goldRim,
    },
    edgeNameEn: { fontSize: 9 },
    edgeName: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.label,
      lineHeight: 16,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      flexShrink: 1,
    },
    edgeScore: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.primary,
      width: 34,
      textAlign: "center",
      writingDirection: "ltr",
    },
    edgeScoreBad: { color: theme.error },
    synergyRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.md,
      marginBottom: SPACING.xs,
    },
    synergyTeam: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    synergyValue: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 16,
      color: theme.textSecondary,
      textAlign: "left",
      writingDirection: "rtl",
    },
    note: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.md,
    },
    hook: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.card,
      marginTop: SPACING.md,
      opacity: 0.6,
    },
    hookText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
    },
    hookNote: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 16,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: 4,
    },
    loading: { paddingVertical: SPACING.huge, alignItems: "center", justifyContent: "center" },
    bottom: {
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.sm,
      borderTopWidth: 1,
      borderTopColor: theme.goldHairline,
      backgroundColor: theme.background,
    },
    again: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: MIN_TOUCH_TARGET + 6,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    againText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.primary,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });
