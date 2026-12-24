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
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LANE_ART } from "../../lib/laneIcons";
import { useDispatch, useSelector } from "react-redux";

import { AppNavigationProp, RootStackParamList } from "../../navigation/types";
import { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes, Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { RADIUS, SPACING, MIN_TOUCH_TARGET } from "../../theme/layout";
import ScreenContainer from "../../components/shared/ScreenContainer";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import FilterChipBar from "../../components/shared/FilterChipBar";
import LoadErrorState from "../../components/shared/LoadErrorState";
import {
  COUNTER_LANES,
  heroLane,
  heroName,
  arabicDigits,
} from "../../lib/heroMatchups";

type Slots = Record<string, string | null>;

const EMPTY_SLOTS: Slots = COUNTER_LANES.reduce<Slots>((acc, lane) => {
  acc[lane.key] = null;
  return acc;
}, {});

export default function CounterPickerScreen() {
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
  // المدخل من تاب «الأدوات» بيحدد الوضع: كونتر التيم (one) ولا المواجهة (two).
  const route = useRoute<RouteProp<RootStackParamList, "Counter">>();
  const [mode, setMode] = useState<"one" | "two">(route.params?.mode ?? "one");
  const [side, setSide] = useState<"mine" | "enemy">("mine");
  // الجهة النشطة في ref كمان عشان الضغطة تستخدم آخر قيمة فورًا، مش قيمة render قديمة.
  const sideRef = useRef<"mine" | "enemy">("mine");
  const chooseSide = useCallback((next: "mine" | "enemy") => {
    sideRef.current = next;
    setSide(next);
    // التركيز بيروح لأول خانة فاضية في الجهة اللي اتختارت.
    setLaneFocus((current) => {
      const target = next === "mine" ? teamsRef.current.mine : teamsRef.current.enemy;
      const empty = COUNTER_LANES.find((lane) => !target[lane.key]);
      return empty ? empty.key : null;
    });
  }, []);
  // المسار المختار: هو اللي بيحرّك الفلتر والكارت المحدد في الاتجاهين
  // (شيب ← كارت، وكارت ← شيب). بيبدأ على أول مسار (نفس الكارت المحدد من أول
  // فتحة) عشان الشيب والكارت مايتناقضوش، و«كل المسارات» اختيار صريح منه.
  const [laneFocus, setLaneFocus] = useState<string | null>(COUNTER_LANES[0]?.key ?? null);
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
    () => (laneFocus ? heroes.filter((hero) => heroLane(hero) === laneFocus) : heroes),
    [heroes, laneFocus],
  );

  // الضغط على بطل بيملا خانة مساره — ولو المسار مليان بيستبدل اللي فيه.
  const pickHero = useCallback(
    (hero: Hero) => {
      const laneKey = heroLane(hero);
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
      // المسار بيروح لمسار البطل اللي اتضغط، والإطار بيتنقل عليه.
      setLaneFocus(laneKey);
      setHeroFocus(heroId);
    },
    [twoTeams],
  );

  const clearSlot = useCallback(
    (laneKey: string, targetSide: "mine" | "enemy") => {
      setTeams((current) => ({
        ...current,
        [targetSide]: { ...current[targetSide], [laneKey]: null },
      }));
    },
    [],
  );

  // لما الخمس مسارات يتملوا الضغط على أي بطل بيستبدل بطل مساره على طول،
  // فالتعتيم/التعطيل بيبقى في نص الطريق بس (وأنت لسه بتختار).
  const allFilled = filledCount === COUNTER_LANES.length;
  const nextLaneKey = useMemo(
    () => COUNTER_LANES.find((lane) => !activeSlots[lane.key])?.key ?? null,
    [activeSlots],
  );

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
    // الكارت المحدد = المسار اللي في الفلتر؛ ولو الفلتر «كل المسارات» بيرجع
    // لأول خانة فاضية (الاختيار بيكمّل لوحده).
    const focusKey = laneFocus ?? nextLaneKey;
    // الخانة اللي انت واقف عليها بتتعلم سواء كانت فاضية أو مليانة — قبل كده
    // كان التحديد بيظهر على الخانة الفاضية بس، فكارت مليان مالوش أي علامة.
    const isFocused = isActiveRow && lane.key === focusKey;
    return (
      <Pressable
        key={lane.key}
        style={[styles.slot, isFocused && styles.slotNext]}
        onPress={() => {
          if (twoTeams && targetSide !== side) chooseSide(targetSide);
          setLaneFocus((current) => (current === lane.key ? null : lane.key));
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={`مسار ${lane.label}`}
      >
        {hero ? (
          <>
            <ImageWithFallback uri={hero.image_url ?? hero.full_image_url} style={styles.slotAvatar} />
            <Text style={styles.slotName} numberOfLines={1}>
              {heroName(hero)}
            </Text>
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
      <CustomHeader
        title={twoTeams ? "اختار الفريقين" : "اختار تيم الخصم"}
        canGoBack={navigation.canGoBack()}
      />

      <View style={styles.modeRow}>
        {(["one", "two"] as const).map((option) => {
          const active = mode === option;
          const label = option === "one" ? "تيم واحد" : "فريقين";
          return (
            <TouchableOpacity
              key={option}
              style={[styles.modePill, active && styles.modePillActive]}
              onPress={() => {
                setMode(option);
                chooseSide("mine");
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
            >
              <Text style={[styles.modePillText, active && styles.modePillTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {twoTeams ? (
        <>
          <Pressable
            style={styles.sideHead}
            onPress={() => chooseSide("mine")}
            accessibilityRole="button"
            accessibilityLabel="تيمك"
          >
            <Text style={[styles.headTitle, side === "mine" && styles.headTitleActive]}>تيمك</Text>
            <Text style={styles.headSub}>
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
            accessibilityLabel="الخصم"
          >
            <Text style={[styles.headTitle, side === "enemy" && styles.headTitleActive]}>الخصم</Text>
            <Text style={styles.headSub}>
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
            <Text style={styles.headTitle}>تيم الخصم</Text>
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
          value={laneFocus ? laneLabelByKey.get(laneFocus) ?? ALL_LANES : ALL_LANES}
          onChange={(label) => {
            const lane = COUNTER_LANES.find((item) => item.label === label);
            setLaneFocus(lane ? lane.key : null);
          }}
          scrollable
          accessibilityLabel="تصفية حسب المسار"
        />
      </View>

      {filledCount > 0 ? (
        <Text style={styles.hint}>
          {allFilled
            ? "كل المسارات مليانة — اضغط على أي بطل عشان تبدّل بطل مساره"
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
                  ? "قايمة الأبطال مش جاية، جرّب تفتح الشاشة تاني"
                  : "مفيش أبطال في الفلاتر دي"}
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
                  <ImageWithFallback uri={item.image_url ?? item.full_image_url} style={styles.cellImage} />
                  <Text style={styles.cellName} numberOfLines={1}>
                    {heroName(item)}
                  </Text>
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
              <Text style={styles.countLabel}>تيمك · الخصم من {arabicDigits(COUNTER_LANES.length)}</Text>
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
          <Text
            style={[styles.confirmText, canSubmit && styles.confirmTextReady]}
          >
            موافق
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    modeRow: {
      flexDirection: "row-reverse",
      gap: SPACING.xs,
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.sm,
    },
    modePill: {
      flex: 1,
      height: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      alignItems: "center",
      justifyContent: "center",
    },
    modePillActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    modePillText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.body,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    modePillTextActive: { color: theme.onSelectedFill },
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
    slotNext: { borderColor: theme.primary, backgroundColor: theme.selectedFill },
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
    listContent: { paddingHorizontal: SPACING.md, paddingBottom: 96 },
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
    cellImage: { width: 62, height: 62, borderRadius: 31 },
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
