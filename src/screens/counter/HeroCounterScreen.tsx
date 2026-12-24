// src/screens/counter/HeroCounterScreen.tsx
//
// «كونتر الهيرو» — بطل واحد داخل، ومين يغلبه بره.
//
// الحساب مش جديد: نفس محرّك المواجهات (`scoreHeroes`) اللي شاشة «كونتر التيم»
// بتستخدمه، بس بتشكيلة من بطل واحد. كل صف بيقول الدليل اللي جابه:
//   +٣ = الطرفين متفقين (البطل قاله، والخصم حاططه في «ضعيف ضده»)
//   +١ = طرف واحد قالها
// ومفيش أي رقم غير كده: اللي مالهوش علاقة مسجّلة بيتقال في سطر تحت.

import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { useRoute, RouteProp } from "@react-navigation/native";

import { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes, Hero } from "../../store/slices/heroesSlice";
import { RootStackParamList } from "../../navigation/types";
import { supabase } from "../../lib/supabaseClient";
import { useTheme } from "../../context/ThemeContext";
import HeroName from "../../components/heroes/HeroName";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import ScreenContainer from "../../components/shared/ScreenContainer";
import CustomHeader from "../../components/shared/CustomHeader";
import HeroPickerModal from "../../components/shared/HeroPickerModal";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import LoadErrorState from "../../components/shared/LoadErrorState";
import SectionHead from "../../components/shared/SectionHead";
import {
  MatchupRow,
  arabicDigits,
  fetchMatchupHeroes,
  heroLane,
  heroName,
  heroRole,
  scoreHeroes,
} from "../../lib/heroMatchups";

type Route = RouteProp<RootStackParamList, "HeroCounter">;

/** ليه الصف ده موجود: نفس قاعدة النقط في المحرّك. */
function evidenceLabel(score: number): string {
  return Math.abs(score) >= 3 ? "الطرفين متفقين" : "دليل من طرف واحد";
}

export default function HeroCounterScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const route = useRoute<Route>();

  const heroes = useSelector((state: RootState) => state.heroes.data);
  const status = useSelector((state: RootState) => state.heroes.status);

  const [pool, setPool] = useState<Hero[] | null>(null);
  // «إزاي تلعب ضده» مش من محرّك المواجهات: نقاط الضعف ونص أسلوب اللعب
  // مسجّلين في جدول الأبطال نفسه (weaknesses وplaystyle_tips) لكل الـ121.
  const [notes, setNotes] = useState<{ weaknesses: string[]; tips: string } | null>(null);
  // دليل المحرّر من جدول hero_counter_guides: نصايحه وقايمته بيكتبها بنفسه من
  // لوحة الإدارة. لو مفيش صف (أو الصف مخفي) الشاشة بتكمل على المحرّك
  // والبيانات المسجّلة في جدول الأبطال، زي الأول بالظبط.
  const [guide, setGuide] = useState<{ tips: string; counterHeroIds: string[] | null } | null>(
    null,
  );
  const [heroId, setHeroId] = useState<string | null>(route.params?.heroId ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (heroes.length === 0 && status === "idle") void dispatch(fetchHeroes(null));
  }, [dispatch, heroes.length, status]);

  useEffect(() => {
    let alive = true;
    void fetchMatchupHeroes().then((list) => {
      if (alive) setPool(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const source = pool && pool.length > 0 ? pool : heroes;

  useEffect(() => {
    if (!heroId) {
      setNotes(null);
      setGuide(null);
      return;
    }
    setGuide(null);
    let alive = true;
    void (async () => {
      const { data } = await supabase
        .from("heroes")
        .select("id,weaknesses,playstyle_tips")
        .eq("id", heroId)
        .maybeSingle();
      if (!alive) return;
      const row = (data ?? {}) as { weaknesses?: unknown; playstyle_tips?: unknown };
      const list = Array.isArray(row.weaknesses)
        ? (row.weaknesses as unknown[]).map((entry) => String(entry)).filter(Boolean)
        : [];
      const tipsRaw = row.playstyle_tips as { ar?: string } | string | null | undefined;
      const tips =
        typeof tipsRaw === "string" ? tipsRaw : (tipsRaw?.ar ?? "");
      setNotes({ weaknesses: list, tips });

      const { data: guideRow } = await supabase
        .from("hero_counter_guides")
        .select("tips,counter_hero_ids,is_visible")
        .eq("hero_id", heroId)
        .maybeSingle();
      if (!alive) return;
      const guideData = guideRow as
        | { tips?: string | null; counter_hero_ids?: string[] | null; is_visible?: boolean }
        | null;
      if (!guideData || guideData.is_visible === false) {
        setGuide(null);
      } else {
        setGuide({
          tips: (guideData.tips ?? "").trim(),
          counterHeroIds:
            Array.isArray(guideData.counter_hero_ids) && guideData.counter_hero_ids.length > 0
              ? guideData.counter_hero_ids.map((id: string) => String(id))
              : null,
        });
      }
    })();
    return () => {
      alive = false;
    };
  }, [heroId]);

  // البطل الأول بيتحدد لوحده لما الأبطال توصل: الشاشة بتتفتح من التاب من غير
  // باراميتر، ومن غير السطر ده كان heroId بيفضل null فالنصايح ماكانتش بتتجاب
  // خالص (البطل بيظهر لكن «نقاط ضعفه» مايظهرش).
  useEffect(() => {
    if (heroId) return;
    if (source.length === 0) return;
    setHeroId(String(source[0].id));
  }, [heroId, source]);

  const selected = useMemo(() => {
    if (source.length === 0) return null;
    const wanted = heroId ?? String(source[0].id);
    return source.find((hero) => String(hero.id) === wanted) ?? source[0];
  }, [source, heroId]);

  const rows = useMemo(() => {
    if (!selected || source.length === 0) return [] as MatchupRow[];
    return scoreHeroes(source, [selected]);
  }, [source, selected]);

  // اللي بيغلبوه: نتيجة موجبة للبطل التاني في مواجهة البطل المختار.
  const engineBeats = useMemo(
    () =>
      rows
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score || b.evidence - a.evidence)
        .slice(0, 10),
    [rows],
  );
  // قايمة المحرّر (لو موجودة) هي اللي تظهر، بترتيبها، والدليل بيقول إنها منه.
  const editorBeats = useMemo(() => {
    if (!guide?.counterHeroIds) return null;
    const byId = new Map(source.map((hero) => [String(hero.id), hero] as const));
    return guide.counterHeroIds
      .map((id) => byId.get(id))
      .filter((hero): hero is Hero => Boolean(hero))
      .map((hero) => ({ hero, score: 3, evidence: 1, contradictions: 0, beats: [], loses: [] }) as MatchupRow);
  }, [guide, source]);
  const beats = editorBeats ?? engineBeats;
  // اللي البطل المختار بيغلبهم: نتيجة سالبة للبطل التاني.
  const beaten = useMemo(
    () =>
      rows
        .filter((row) => row.score < 0)
        .sort((a, b) => a.score - b.score || b.evidence - a.evidence)
        .slice(0, 10),
    [rows],
  );
  const noEvidence = rows.filter((row) => row.evidence === 0).length;

  const loading = !pool && heroes.length === 0;

  const row = (entry: MatchupRow, tone: "good" | "bad") => {
    const hero = entry.hero;
    const points = Math.abs(entry.score);
    return (
      <View key={`${tone}-${hero.id}`} style={styles.row}>
        <ImageWithFallback uri={hero.image_url} style={styles.portrait} />
        <View style={styles.rowText}>
          <HeroName hero={hero} style={styles.rowName} enStyle={styles.rowNameEn} numberOfLines={1} />
          <Text style={styles.rowMeta} numberOfLines={1}>
            {[heroLane(hero), heroRole(hero), evidenceLabel(entry.score)]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <View
          style={[
            styles.points,
            tone === "good" ? styles.pointsGood : styles.pointsBad,
          ]}
        >
          <Text style={styles.pointsText}>{arabicDigits(points)}</Text>
        </View>
      </View>
    );
  };

  return (
    <ScreenContainer bare>
      <CustomHeader title="كونتر الهيرو" canGoBack />
      {/* البطل المختار مثبت تحت الهيدر: وهو بينزل يقرأ النصايح ماينساش هو
          بيتكلم عن مين، والضغط عليه بيفتح شبكة الأبطال تاني. */}
      {selected ? (
        <TouchableOpacity
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel={`تغيير البطل — الحالي ${heroName(selected)}`}
          style={styles.stickyCard}
          onPress={() => setPickerOpen(true)}
        >
          <ImageWithFallback uri={selected.image_url} style={styles.stickyArt} />
          <View style={styles.stickyText}>
            <HeroName
              hero={selected}
              style={styles.stickyName}
              enStyle={styles.stickyNameEn}
              numberOfLines={1}
            />
            <Text style={styles.stickyMeta} numberOfLines={1}>
              {[heroLane(selected), heroRole(selected)].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <Text style={styles.changeLabel}>تغيير</Text>
          <Ionicons name="chevron-back" size={14} color={theme.primary} />
        </TouchableOpacity>
      ) : null}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="اختار بطل"
          style={styles.pickButton}
          onPress={() => setPickerOpen(true)}
        >
          <Ionicons name="grid-outline" size={16} color={theme.onPrimaryFill} />
          <Text style={styles.pickLabel}>اختار بطل</Text>
        </TouchableOpacity>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : !selected ? (
          <LoadErrorState message="تعذر تحميل الأبطال." onRetry={() => void dispatch(fetchHeroes(null))} />
        ) : (
          <>
            <SectionHead
              title={`يغلبه (${arabicDigits(beats.length)})${editorBeats ? " · من الدليل" : ""}`}
            />
            {beats.length > 0 ? (
              <View style={styles.card}>{beats.map((entry) => row(entry, "good"))}</View>
            ) : (
              <Text style={styles.empty}>
                مفيش بطل مسجّل إنه بيغلب {heroName(selected)} في الداتا.
              </Text>
            )}

            <SectionHead title={`${heroName(selected)} يغلب (${arabicDigits(beaten.length)})`} />
            {beaten.length > 0 ? (
              <View style={styles.card}>{beaten.map((entry) => row(entry, "bad"))}</View>
            ) : (
              <Text style={styles.empty}>مفيش بطل مسجّل إنه بيخسر قدامه.</Text>
            )}

            {notes && notes.weaknesses.length > 0 ? (
              <>
                <SectionHead title="نقاط ضعفه" />
                <View style={styles.card}>
                  {notes.weaknesses.map((line, index) => (
                    <View key={`weak-${index}`} style={styles.tipRow}>
                      <View style={styles.tipDot} />
                      <Text style={styles.tipText}>{line}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {notes && notes.tips ? (
              <>
                <SectionHead title="إزاي بيلعب" compact />
                <View style={styles.card}>
                  <Text style={styles.tipParagraph}>{notes.tips}</Text>
                </View>
              </>
            ) : null}

            {guide?.tips ? (
              <>
                <SectionHead title="إزاي تلعب ضده" />
                <View style={styles.card}>
                  <Text style={styles.tipParagraph}>{guide.tips}</Text>
                </View>
              </>
            ) : null}

            <Text style={styles.honest}>
              {editorBeats
                ? "قايمة «يغلبه» دي مكتوبة في دليل المحرّر، مش محسوبة من المحرّك."
                : `${arabicDigits(noEvidence)} بطل مالهومش أي علاقة مسجّلة بـ${heroName(selected)}، فمش ظاهرين في القايمتين.`}
            </Text>
            <Text style={styles.honest}>
              الأرقام من العلاقات المسجّلة في بيانات اللعبة بس: ٣ = الطرفين متفقين، ١ = طرف واحد.
            </Text>
          </>
        )}
      </ScrollView>

      <HeroPickerModal
        visible={pickerOpen}
        heroes={source}
        selectedId={selected ? String(selected.id) : null}
        onClose={() => setPickerOpen(false)}
        onPick={(id) => setHeroId(id)}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: SPACING.md + 2,
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.xxxl,
      gap: SPACING.sm,
    },
    stickyCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    stickyArt: { width: 44, height: 44, borderRadius: 22 },
    stickyText: { flex: 1, alignItems: "flex-end" },
    stickyName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    stickyMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 1,
    },
    changeLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption + 1,
      color: theme.primary,
      writingDirection: "rtl",
    },
    pickButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primaryFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
    },
    pickLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    heroCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
      padding: SPACING.sm,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    heroArt: { width: 56, height: 56, borderRadius: RADIUS.sm },
    heroText: { flex: 1, alignItems: "flex-end" },
    heroName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    heroMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    loading: { paddingVertical: SPACING.xl, alignItems: "center" },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      minHeight: 56,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    portrait: { width: 40, height: 40, borderRadius: RADIUS.sm },
    rowText: { flex: 1, alignItems: "flex-end" },
    rowNameEn: { fontSize: 10 },
    stickyNameEn: { fontSize: 11 },
    rowName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    points: {
      minWidth: 34,
      height: 26,
      borderRadius: RADIUS.sm,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
    },
    pointsGood: { backgroundColor: theme.successWash, borderColor: theme.success },
    pointsBad: { backgroundColor: theme.errorWash, borderColor: theme.error },
    pointsText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
    },
    empty: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 20,
    },
    tipRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: SPACING.sm,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    tipDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      marginTop: 7,
      backgroundColor: theme.primary,
    },
    tipText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 21,
      color: theme.textBody,
      textAlign: "right",
      writingDirection: "rtl",
    },
    tipParagraph: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      color: theme.textBody,
      textAlign: "right",
      writingDirection: "rtl",
      padding: SPACING.md,
    },
    honest: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 18,
      marginTop: 2,
    },
  });
