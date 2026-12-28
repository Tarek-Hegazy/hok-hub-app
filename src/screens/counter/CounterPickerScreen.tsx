// src/screens/counter/CounterPickerScreen.tsx
//
// «المواجهات» — خطوة اختيار فريق الخصم: خمس خانات، خانة لكل مسار.
// الضغط على بطل بيملا خانة مساره، ولو المسار مليان بيتستبدل البطل على طول.
// أبطال المسار المقفول بيبقوا معتّمين عشان الخانة تفضل واضحة في الصف فوق.
// «موافق» بيفتح بس لما الخمس مسارات يتملوا.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Image,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LANE_ART } from "../../lib/laneIcons";
import { useDispatch, useSelector } from "react-redux";

import { AppNavigationProp } from "../../navigation/types";
import { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes, Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { RADIUS, SPACING, MIN_TOUCH_TARGET, SCREEN_TOP_GAP } from "../../theme/layout";
import ScreenContainer from "../../components/shared/ScreenContainer";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import HeroName from "../../components/heroes/HeroName";
import FilterChipBar from "../../components/shared/FilterChipBar";
import LoadErrorState from "../../components/shared/LoadErrorState";
import { COUNTER_LANES, heroLane, heroName, arabicDigits } from "../../lib/heroMatchups";

type Slots = Record<string, string | null>;

const EMPTY_SLOTS: Slots = COUNTER_LANES.reduce<Slots>((acc, lane) => {
  acc[lane.key] = null;
  return acc;
}, {});

export default function CounterPickerScreen({ mode }: { mode: "one" | "two" }) {
  const navigation = useNavigation<AppNavigationProp>();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const { theme, mode: themeMode } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const heroes = useSelector((state: RootState) => state.heroes.data);
  const status = useSelector((state: RootState) => state.heroes.status);
  // الفريقين في حالة واحدة: mine و enemy، كل واحد خمس خانات.
  const [teams, setTeams] = useState<{ mine: Slots; enemy: Slots }>({
    mine: EMPTY_SLOTS,
    enemy: EMPTY_SLOTS,
  });
  const slots = teams.enemy;
  const mySlots = teams.mine;
  const teamsRef = useRef(teams);
  teamsRef.current = teams;
  // الوضع جاي من الشاشة اللي بتستدعي المكوّن: «كونتر التيم» = one،
  // «المواجهة» = two. مفيش تبويب جوه الشاشة يغيّره — كل أداة ليها شاشتها.
  const [side, setSide] = useState<"mine" | "enemy">("mine");
  // الجهة النشطة في ref كمان عشان الضغطة تستخدم آخر قيمة فورًا، مش قيمة render قديمة.
  const sideRef = useRef<"mine" | "enemy">("mine");
  const chooseSide = useCallback((next: "mine" | "enemy") => {
    sideRef.current = next;
    setSide(next);
    // تبديل الفريق مابيلمسش الكارت النشط ولا الفلتر — الاتنين ملك المستخدم.
  }, []);
  // اتجاه واحد (قرار طارق ٢٤ ديسمبر):
  //   • activeLane = الكارت النشط. ملك المستخدم لوحده: بيتغيّر بالضغط على
  //     الكارت بس، والشيبس مايلمسوهوش.
  //   • laneFilter = فلتر الشريط. بيتغيّر من الشيبس، والكارت بيكتب فيه
  //     (كارت ← شريط)، مش العكس.
  const [activeLane, setActiveLane] = useState<string | null>(COUNTER_LANES[0]?.key ?? null);
  const [laneFilter, setLaneFilter] = useState<string | null>(null);
  // آخر بطل اتضغط عليه: بياخد إطار، والمسار بيروح لمساره على طول، والإطار
  // بيتنقل لأي بطل تختاره بعده.
  const [heroFocus, setHeroFocus] = useState<string | null>(null);

  useEffect(() => {
    if (heroes.length === 0 && status === "idle") void dispatch(fetchHeroes(null));
  }, [dispatch, heroes.length, status]);

  const byId = useMemo(
    () => new Map(heroes.map((hero) => [String(hero.id), hero] as const)),
    [heroes],
  );

  const laneOptions = useMemo(() => ["كل المسارات", ...COUNTER_LANES.map((l) => l.label)], []);
  const ALL_LANES = "كل المسارات";
  const laneLabelByKey = useMemo(() => {
    const map = new Map<string, string>();
    COUNTER_LANES.forEach((lane) => map.set(lane.key, lane.label));
    return map;
  }, []);

  const countFilled = (target: Slots) => COUNTER_LANES.filter((lane) => target[lane.key]).length;
  const twoTeams = mode === "two";
  const enemyFilled = countFilled(slots);
  const mineFilled = countFilled(mySlots);
  const activeSlots = twoTeams && side === "mine" ? mySlots : slots;
  const filledCount = twoTeams && side === "mine" ? mineFilled : enemyFilled;
  const filteredHeroes = useMemo(
    () => (laneFilter ? heroes.filter((hero) => heroLane(hero) === laneFilter) : heroes),
    [heroes, laneFilter],
  );

  // الضغط على بطل بيحطه في **الكارت النشط** اللي المستخدم واقف عليه، مش في
  // كارت مسار البطل. الأبطال بتتلعب بره مسارها (كلاش لين بيلعب هارفست)، والقرار
  // ده للمستخدم مش للتطبيق. فلتر المسار بيفلتر القايمة بس ومابيوجّهش الاختيار.
  const pickHero = useCallback(
    (hero: Hero) => {
      const laneKey =
        activeLane && COUNTER_LANES.some((lane) => lane.key === activeLane)
          ? activeLane
          : heroLane(hero);
      if (!COUNTER_LANES.some((lane) => lane.key === laneKey)) return;
      const target: "mine" | "enemy" = twoTeams ? sideRef.current : "enemy";
      const other: "mine" | "enemy" = target === "mine" ? "enemy" : "mine";
      const heroId = String(hero.id);
      // البطل ماينفعش يبقى في الفريقين: لو كان متسجّل في الجهة التانية بيتشال منها.
      setTeams((current) => {
        const cleaned = { ...current[other] };
        COUNTER_LANES.forEach((lane) => {
          if (cleaned[lane.key] === heroId) cleaned[lane.key] = null;
        });
        const next = {
          ...current,
          [target]: { ...current[target], [laneKey]: heroId },
          [other]: cleaned,
        };
        return next;
      });
      // الكارت النشط والفلتر مايتغيّروش بعد الاختيار: المستخدم بيختار لنفس
      // الكارت اللي فتحه، ولو الفلتر اتحرك كان هيزوّد الاختيار اللي بعده.
      setHeroFocus(heroId);
    },
    [twoTeams, activeLane],
  );

  const clearSlot = useCallback((laneKey: string, targetSide: "mine" | "enemy") => {
    setTeams((current) => ({
      ...current,
      [targetSide]: { ...current[targetSide], [laneKey]: null },
    }));
  }, []);

  // لما الخمس مسارات يتملوا الضغط على أي بطل بيستبدل بطل مساره على طول،
  // فالتعتيم/التعطيل بيبقى في نص الطريق بس (وأنت لسه بتختار).
  const allFilled = filledCount === COUNTER_LANES.length;

  const lineupIds = useMemo(
    () => COUNTER_LANES.map((lane) => slots[lane.key]).filter((id): id is string => Boolean(id)),
    [slots],
  );
  const myLineupIds = useMemo(
    () => COUNTER_LANES.map((lane) => mySlots[lane.key]).filter((id): id is string => Boolean(id)),
    [mySlots],
  );

  const canSubmit = twoTeams
    ? myLineupIds.length === COUNTER_LANES.length && lineupIds.length === COUNTER_LANES.length
    : lineupIds.length === COUNTER_LANES.length;

  const submit = useCallback(() => {
    if (!canSubmit) return;
    if (twoTeams) {
      navigation.navigate("CounterVersus", { myIds: myLineupIds, enemyIds: lineupIds });
      return;
    }
    navigation.navigate("CounterResults", { heroIds: lineupIds });
  }, [canSubmit, lineupIds, myLineupIds, navigation, twoTeams]);

  const renderSlot = (
    lane: (typeof COUNTER_LANES)[number],
    target: Slots,
    targetSide: "mine" | "enemy",
  ) => {
    const heroId = target[lane.key];
    const hero = heroId ? byId.get(heroId) : null;
    const isActiveRow = !twoTeams || targetSide === side;
    // الكارت النشط = activeLane بس. مفيش أي اشتقاق من الفلتر، و«كل المسارات»
    // مابيرجّعش الكارت للديفولت.
    const isFocused = isActiveRow && lane.key === activeLane;
    return (
      <Pressable
        key={lane.key}
        style={[styles.slot, isFocused && styles.slotNext]}
        onPress={() => {
          if (twoTeams && targetSide !== side) chooseSide(targetSide);
          // الكارت بيكتب في الشريط (اتجاه واحد)، ومابيتغيّرش من الشريط.
          setActiveLane(lane.key);
          setLaneFilter(lane.key);
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={`مسار ${lane.label}`}
      >
        {isFocused ? (
          <View style={styles.slotCheck}>
            <Ionicons name="checkmark" size={11} color={theme.onPrimaryFill} />
          </View>
        ) : null}
        {hero ? (
          <>
            <ImageWithFallback
              uri={hero.image_url ?? hero.full_image_url}
              style={styles.slotAvatar}
            />
            <HeroName
              hero={hero}
              style={[styles.slotName, isFocused && styles.slotNameActive]}
              enStyle={styles.slotNameEn}
              stacked
              numberOfLines={1}
            />
            <Pressable
              onPress={() => clearSlot(lane.key, targetSide)}
              style={styles.slotClear}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`إزالة ${heroName(hero)}`}
            >
              <Ionicons name="close" size={12} color={theme.textSecondary} />
            </Pressable>
          </>
        ) : (
          <>
            <View style={[styles.slotIconRing, themeMode === "light" && styles.slotIconRingLight]}>
              <Image
                source={
                  themeMode === "light" || isFocused
                    ? LANE_ART[lane.art].base
                    : LANE_ART[lane.art].active
                }
                style={[styles.laneIcon, !isFocused && styles.laneIconDim]}
                resizeMode="contain"
              />
            </View>
            <Text style={[styles.slotLabel, isFocused && styles.slotLabelNext]}>{lane.label}</Text>
          </>
        )}
      </Pressable>
    );
  };

  return (
    <ScreenContainer withImage bare>
      <CustomHeader title={twoTeams ? "المواجهة" : "كونتر التيم"} canGoBack />

      {twoTeams ? (
        <>
          <Pressable
            style={styles.sideHead}
            onPress={() => chooseSide("mine")}
            accessibilityRole="button"
            accessibilityLabel="تيم 1"
          >
            <Text style={[styles.headTitle, side === "mine" && styles.headTitleActive]}>تيم 1</Text>
            <Text style={[styles.headSub, styles.headCounter]}>
              {arabicDigits(mineFilled)} / {arabicDigits(COUNTER_LANES.length)}
            </Text>
          </Pressable>
          <View style={styles.slotsRow}>
            {COUNTER_LANES.map((lane) => renderSlot(lane, mySlots, "mine"))}
          </View>
          <Pressable
            style={styles.sideHead}
            onPress={() => chooseSide("enemy")}
            accessibilityRole="button"
            accessibilityLabel="تيم 2"
          >
            <Text style={[styles.headTitle, side === "enemy" && styles.headTitleActive]}>
              تيم 2
            </Text>
            <Text style={[styles.headSub, styles.headCounter]}>
              {arabicDigits(enemyFilled)} / {arabicDigits(COUNTER_LANES.length)}
            </Text>
          </Pressable>
          <View style={styles.slotsRow}>
            {COUNTER_LANES.map((lane) => renderSlot(lane, slots, "enemy"))}
          </View>
        </>
      ) : (
        <>
          <View style={styles.head}>
            <Text style={styles.headTitle}>تيم 2</Text>
            <Text style={styles.headSub}>اختار بطل واحد لكل مسار من الخمسة</Text>
          </View>
          <View style={styles.slotsRow}>
            {COUNTER_LANES.map((lane) => renderSlot(lane, slots, "enemy"))}
          </View>
        </>
      )}

      <View style={styles.filters}>
        <FilterChipBar
          options={laneOptions}
          value={laneFilter ? (laneLabelByKey.get(laneFilter) ?? ALL_LANES) : ALL_LANES}
          onChange={(label) => {
            // الشريط بيغيّر الفلتر بس — الكارت النشط مايتلمسش.
            const lane = COUNTER_LANES.find((item) => item.label === label);
            setLaneFilter(lane ? lane.key : null);
          }}
          scrollable
          accessibilityLabel="تصفية حسب المسار"
        />
      </View>

      {filledCount > 0 ? (
        <Text style={styles.hint}>
          {allFilled
            ? "كل المسارات ممتلئة — اضغط على أي بطل لتبديل بطل مساره"
            : "اضغط على أي بطل يحلّ في أي مسار"}
        </Text>
      ) : null}

      {heroes.length === 0 ? (
        // فشل التحميل كان بيسيب سبينر بيلف للأبد من غير أي إجراء.
        status === "failed" ? (
          <LoadErrorState
            message="تعذر تحميل الأبطال."
            onRetry={() => void dispatch(fetchHeroes(null))}
          />
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.primary} />
          </View>
        )
      ) : (
        <FlatList
          style={styles.list}
          data={filteredHeroes}
          keyExtractor={(item) => String(item.id)}
          numColumns={4}
          columnWrapperStyle={styles.column}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={7}
          removeClippedSubviews
          ListEmptyComponent={
            <Text style={styles.emptyList}>
              {status === "loading"
                ? "بنحمّل الأبطال…"
                : status === "failed"
                  ? "قائمة الأبطال لا تُحمَّل، حاول فتح الشاشة مرة أخرى"
                  : "لا يوجد أبطال في هذه الفلاتر"}
            </Text>
          }
          renderItem={({ item }) => {
            const lane = heroLane(item);
            const focused = heroFocus === String(item.id);
            return (
              <TouchableOpacity
                style={styles.cell}
                activeOpacity={0.8}
                onPress={() => pickHero(item)}
                accessibilityRole="button"
                accessibilityState={{
                  selected: activeSlots[lane] === String(item.id),
                }}
                accessibilityLabel={heroName(item)}
              >
                <View style={[styles.cellRing, focused && styles.cellRingFocused]}>
                  <ImageWithFallback
                    uri={item.image_url ?? item.full_image_url}
                    style={styles.cellImage}
                  />
                  <HeroName
                    hero={item}
                    style={styles.cellName}
                    enStyle={styles.cellNameEn}
                    stacked
                    numberOfLines={1}
                  />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <View style={[styles.bottom, { paddingBottom: insets.bottom + SPACING.sm }]}>
        <View style={styles.count}>
          {twoTeams ? (
            <>
              <Text style={styles.countValue}>
                {arabicDigits(mineFilled)} · {arabicDigits(enemyFilled)}
              </Text>
              <Text style={styles.countLabel}>
                تيم 1 · تيم 2 من {arabicDigits(COUNTER_LANES.length)}
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.countValue}>
                {arabicDigits(filledCount)} / {arabicDigits(COUNTER_LANES.length)}
              </Text>
              <Text style={styles.countLabel}>مسارات مليانة</Text>
            </>
          )}
        </View>
        <TouchableOpacity
          style={[styles.confirm, canSubmit && styles.confirmReady]}
          onPress={submit}
          disabled={!canSubmit}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSubmit }}
        >
          <Text style={[styles.confirmText, canSubmit && styles.confirmTextReady]}>موافق</Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    sideHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.sm,
    },
    headTitleActive: { color: theme.primary },
    head: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.xs },
    headTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      lineHeight: 24,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    // عدّاد «0 / 5» في صف الفريق: أرقام لاتينية في اتجاه LTR عشان الترتيب
    // مايتقلبش (كان بيطلع «5 / 0» في RTL).
    headCounter: {
      writingDirection: "ltr",
      textAlign: "right",
      fontVariant: ["tabular-nums"],
    },
    headSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 17,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    slotsRow: {
      flexDirection: "row-reverse",
      gap: 7,
      paddingHorizontal: SPACING.lg,
      marginTop: SPACING.md,
    },
    slot: {
      flex: 1,
      height: 86,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
    },
    // الكارت النشط: دهبي ثابت من الثيم (مش لون صورة البطل جواه).
    slotNext: { borderColor: theme.primary, borderWidth: 1.5, backgroundColor: theme.selectedFill },
    slotCheck: {
      position: "absolute",
      top: 4,
      left: 4,
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 2,
    },
    emptyList: {
      color: theme.textSecondary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      textAlign: "center",
      writingDirection: "rtl",
      paddingVertical: SPACING.lg,
    },
    laneIcon: { width: 30, height: 23 },
    // نسخة اللعبة الأساسية غامقة (#242424) ونسخة -active بيضا، فبنختار حسب الثيم
    // وبندى الخانة المختارة وضوح كامل والباقي شفاف شوية.
    laneIconDim: { opacity: 0.5 },
    slotIconRingLight: { backgroundColor: "transparent" },
    slotIconRing: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: theme.goldRim,
      alignItems: "center",
      justifyContent: "center",
    },
    slotAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      borderWidth: 1.5,
      borderColor: theme.primary,
    },
    slotNameEn: { fontSize: 8 },
    // على الكارت النشط (أرضية دهبي) الاسم لازم يبقى بلون النص فوق الدهبي،
    // وإلا كان بيختفي لأن slotName لونه primary.
    slotNameActive: { color: theme.onSelectedFill },
    cellNameEn: { fontSize: 8.5 },
    slotName: {
      maxWidth: 62,
      fontFamily: APP_FONT.bold,
      fontSize: 9.5,
      lineHeight: 13,
      color: theme.primary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    slotLabel: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      lineHeight: 13,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
    },
    slotLabelNext: { color: theme.onSelectedFill, fontFamily: APP_FONT.bold },
    slotClear: {
      position: "absolute",
      top: 4,
      left: 4,
      width: 17,
      height: 17,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    filters: { paddingHorizontal: SPACING.lg, marginTop: SPACING.md },
    hint: {
      paddingHorizontal: SPACING.lg,
      marginTop: SPACING.sm,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 14,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    loading: { flex: 1, alignItems: "center", justifyContent: "center" },
    list: { flex: 1, minHeight: 0, marginTop: SPACING.sm },
    listContent: { paddingHorizontal: SPACING.md, paddingBottom: 96, paddingTop: SCREEN_TOP_GAP },
    column: { flexDirection: "row-reverse", gap: 8, marginBottom: 12 },
    cell: { flex: 1, alignItems: "center" },
    cellRing: {
      alignItems: "center",
      width: "100%",
      borderWidth: 2,
      borderColor: "transparent",
      borderRadius: 14,
      paddingHorizontal: 2,
      paddingVertical: 2,
    },
    cellRingFocused: { borderColor: theme.primary },
    cellDim: { opacity: 0.32 },
    // مربع بحدود مدورة خفيفة زي التيير ليست (RADIUS.md) بدل الدايرة —
    // نفس النسبة (١:١) ونفس قيمة الاستدارة (طلب طارق ٢٧ ديسمبر).
    cellImage: { width: 62, height: 62, borderRadius: RADIUS.md },
    cellName: {
      width: "100%",
      marginTop: 4,
      fontFamily: APP_FONT.regular,
      fontSize: 10.5,
      lineHeight: 15,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    bottom: {
      position: "absolute",
      right: 0,
      left: 0,
      bottom: 0,
      paddingTop: SPACING.sm,
      paddingHorizontal: SPACING.lg,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.backgroundSecondary,
      borderTopWidth: 1,
      borderTopColor: theme.goldHairline,
    },
    count: { flexDirection: "row-reverse", alignItems: "baseline", gap: 5 },
    countValue: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      color: theme.primary,
    },
    countLabel: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    confirm: {
      minWidth: 132,
      height: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.goldRim,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 22,
    },
    confirmReady: { backgroundColor: theme.primaryFill, borderColor: theme.primaryFill },
    confirmText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textMuted,
    },
    confirmTextReady: { color: theme.onPrimaryFill },
  });
