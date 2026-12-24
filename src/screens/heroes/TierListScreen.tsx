import React, { useEffect, useMemo, useState } from "react";
import { formatDate } from "../../lib/format";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import type { Hero } from "../../store/slices/heroesSlice";
import { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import LoadErrorState from "../../components/shared/LoadErrorState";
import { TierListSkeleton } from "../../components/shared/ScreenSkeletons";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { useTheme } from "../../context/ThemeContext";
import CustomPicker from "../../components/shared/CustomPicker";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY, APP_FONT } from "../../theme/typography";
import { getTierColor, getTierTextColor } from "../../theme/tierColors";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import HeroName from "../../components/heroes/HeroName";
import { localizedText } from "../../components/heroes/heroData";
import { RADIUS } from "../../theme/layout";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabaseClient";

const TIERS = ["S", "A", "B", "C", "D"];

export default function TierListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const heroes = useSelector((s: RootState) => s.heroes.data ?? []);
  // الشاشة كانت بتعرض فراغ تام لو تحميل الأبطال فشل — مفيش أي رسالة ولا زرار.
  const heroesStatus = useSelector((s: RootState) => s.heroes.status);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const [lane, setLane] = useState("الكل");
  const [tierFilter, setTierFilter] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  // الشاشة كانت بترسم كل الأبطال (١٣١ صورة) مرة واحدة. بنرسم تير واحد الأول
  // وباقي التييرات بتتضاف مع التمرير - نفس الشكل، تحميل أخف.
  const [visibleTiers, setVisibleTiers] = useState(1);
  const [viewportH, setViewportH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const LANES = ["الكل", "مقاتل", "قاتل", "ساحر", "قناص", "داعم", "مدافع"];
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  useEffect(() => {
    void supabase.rpc("increment_section_view", { p_section_key: "tier_list" }).then(
      () => undefined,
      () => undefined,
    );
    // آخر مرة اتغيّر فيها أي بطل — السكربت بيكتب updated_at مع كل تحديث.
    void supabase
      .from("heroes")
      .select("updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(
        ({ data }: { data: { updated_at: string } | null }) => {
          if (!data?.updated_at) return;
          const date = new Date(data.updated_at);
          if (Number.isNaN(date.getTime())) return;
          setLastUpdated(formatDate(date));
        },
        () => undefined,
      );
  }, []);
  const laneOf = (h: Hero) => {
    try {
      const r = typeof h.role === "string" ? JSON.parse(h.role) : h.role;
      return (r?.all || [r?.ar]).join(" ");
    } catch {
      return "";
    }
  };
  // التييرات اللي فيها أبطال فعلًا بعد فلتر المسار.
  const tiersWithHeroes = useMemo(
    () =>
      TIERS.map((tier) => ({
        tier,
        list: heroes.filter(
          (h) =>
            (h.tier || "").toUpperCase() === tier &&
            (lane === "الكل" || laneOf(h).includes(lane)),
        ),
      }))
        .filter((entry) => entry.list.length > 0)
        .filter((entry) => tierFilter === null || entry.tier === tierFilter),
    [heroes, lane, tierFilter],
  );
  const shownTiers = tiersWithHeroes.slice(0, visibleTiers);

  // لو المحتوى المعروض أصغر من الشاشة (تير واحد أو فلتر ضيق) مفيش تمرير،
  // فبنعرض باقي التييرات على طول بدل ما الشاشة تفضل نصها فاضي.
  useEffect(() => {
    if (viewportH > 0 && contentH > 0 && contentH <= viewportH + 40) {
      setVisibleTiers((count) => (count < tiersWithHeroes.length ? tiersWithHeroes.length : count));
    }
  }, [viewportH, contentH, tiersWithHeroes.length]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      scrollEventThrottle={32}
      onLayout={(event) => setViewportH(event.nativeEvent.layout.height)}
      onContentSizeChange={(_width, height) => setContentH(height)}
      onScroll={(event) => {
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
        const nearBottom =
          contentOffset.y + layoutMeasurement.height >= contentSize.height - 400;
        if (nearBottom) {
          setVisibleTiers((count) =>
            count < tiersWithHeroes.length ? count + 1 : count,
          );
        }
      }}
    >
      <View style={styles.headRow}>
        <Text style={styles.subtitle}>
          ترتيب الأبطال حسب قوة الموسم الحالي، ويتحدث مع تحديث بيانات اللعبة.
        </Text>
        {lastUpdated ? <Text style={styles.lastUpdated}>آخر تحديث: {lastUpdated}</Text> : null}
      </View>
      {/* الفلترة بقت بوتوم شيت زي الأبطال والمعدات بالظبط: الدور والتيير،
          والافتراضي «الكل» (طلب طارق 21 ديسمبر). */}
      <View style={styles.filterRow}>
        <View style={styles.filterCell}>
          <CustomPicker
            placeholder="الدور"
            items={LANES.map((option) => ({
              label: option,
              value: option === "الكل" ? null : option,
            }))}
            selectedValue={lane === "الكل" ? null : lane}
            onValueChange={(value) => setLane(value ?? "الكل")}
            modalTitle="تصفية حسب الدور"
            compact
          />
        </View>
        <View style={styles.filterCell}>
          <CustomPicker
            placeholder="التيير"
            items={[
              { label: "الكل", value: null },
              ...TIERS.map((tier) => ({ label: tier, value: tier as string | null })),
            ]}
            selectedValue={tierFilter}
            onValueChange={(value) => setTierFilter(value)}
            modalTitle="تصفية حسب التيير"
            compact
          />
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={compact ? "عرض الأقسام" : "عرض صف واحد"}
          onPress={() => setCompact((v) => !v)}
          style={styles.viewToggle}
        >
          <Ionicons
            name={compact ? "grid-outline" : "reorder-four-outline"}
            size={18}
            color={theme.primary}
          />
        </TouchableOpacity>
      </View>
      {heroes.length === 0 && heroesStatus === "failed" ? (
        <LoadErrorState
          message="تعذر تحميل الأبطال. جرّب تاني."
          offline={isConnected === false}
          onRetry={() => void dispatch(fetchHeroes(null))}
        />
      ) : null}
      {/* الشاشة كانت بتفضل فاضية تحت الفلاتر لحد ما الـ١٣١ صورة تنزل.
          السكلتون بيرسم نفس الصفوف بمقاساتها فمفيش قفزة عند الوصول. */}
      {heroes.length === 0 && heroesStatus !== "failed" ? <TierListSkeleton /> : null}
      {shownTiers.map(({ tier, list }) => {
        return (
          <View key={tier} style={[styles.row, compact && styles.rowCompact]}>
            <View
              style={[
                styles.badge,
                compact && styles.badgeCompact,
                { backgroundColor: getTierColor(tier, theme) },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  compact && styles.badgeTextCompact,
                  { color: getTierTextColor(tier, theme) },
                ]}
              >
                {tier}
              </Text>
            </View>
            {compact ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.stripScroll}
                contentContainerStyle={styles.strip}
              >
                {list.map((h) => (
                  <TouchableOpacity
                    key={h.id}
                    style={styles.heroStrip}
                    onPress={() => navigation.navigate("HeroDetail", { heroId: String(h.id) })}
                  >
                    <ImageWithFallback
                      uri={h.image_url}
                      style={styles.imgStrip}
                      contentFit="cover"
                    />
                    <HeroName
                      hero={h}
                      style={styles.nameStrip}
                      enStyle={styles.nameEn}
                      stacked
                      numberOfLines={1}
                    />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.grid}>
                {list.map((h) => (
                  <TouchableOpacity
                    key={h.id}
                    style={styles.hero}
                    onPress={() => navigation.navigate("HeroDetail", { heroId: String(h.id) })}
                  >
                    <ImageWithFallback uri={h.image_url} style={styles.img} contentFit="cover" />
                    <HeroName
                      hero={h}
                      style={styles.name}
                      enStyle={styles.nameEn}
                      stacked
                      numberOfLines={1}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: 15,
      paddingTop: 8,
      paddingBottom: 40,
      backgroundColor: theme.background,
      flexGrow: 1,
    },
    filters: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, paddingBottom: 14 },
    chipActiveLane: {},
    chip: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 14,
      minHeight: 36,
      justifyContent: "center",
      paddingVertical: 7,
      backgroundColor: theme.surface,
    },
    chipActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    chipText: { fontFamily: APP_FONT.medium, fontSize: 12, color: theme.textSecondary },
    chipTextActive: { color: theme.onSelectedFill, fontFamily: APP_FONT.bold },
    headRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 15 },
    subtitle: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      writingDirection: "rtl",
      flex: 1,
    },
    lastUpdated: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
      marginBottom: 6,
    },
    filterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 15,
      marginBottom: 10,
    },
    filterCell: { flex: 1 },
    viewToggle: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.chip,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    row: {
      // البادج (S/A/B) على الشمال والصور على يمينه — عكس اللي كان.
      // الحرف بياخد ارتفاع الكارت كله (24 ديسمبر)، فالصف مبقاش فيه بادينج
      // والحشو اتنقل جوه المحتوى.
      flexDirection: "row",
      alignItems: "stretch",
      marginBottom: 12,
      backgroundColor: theme.surface,
      borderRadius: RADIUS.card,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 0,
      overflow: "hidden",
    },
    badge: {
      width: 34,
      alignSelf: "stretch",
      borderTopLeftRadius: RADIUS.card,
      borderBottomLeftRadius: RADIUS.card,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeText: {
      fontFamily: APP_FONT.bold,
      fontSize: 18,
      lineHeight: 20,
      includeFontPadding: false,
      textAlignVertical: "center",
      transform: [{ translateY: 2.375 }],
    },
    rowCompact: { padding: 0, alignItems: "stretch" },
    badgeCompact: { width: 26, alignSelf: "stretch", borderTopLeftRadius: RADIUS.card, borderBottomLeftRadius: RADIUS.card },
    badgeTextCompact: { fontSize: 13, lineHeight: 15 },
    stripScroll: { flex: 1 },
    // الشريط الأفقي بيتسحب ناحية الشمال (اتجاه طبيعي) بدل ما يتسحب بالعكس.
    strip: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 10, paddingVertical: 10 },
    heroStrip: { width: 46, alignItems: "center" },
    imgStrip: { width: 42, height: 42, borderRadius: RADIUS.md },
    nameEn: { fontSize: 8.5 },
    nameStrip: {
      width: "100%",
      textAlign: "center",
      fontSize: 10,
      fontFamily: APP_FONT.medium,
      color: theme.textSecondary,
      marginTop: 2,
      writingDirection: "rtl",
    },
    grid: { flex: 1, flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, padding: 10 },
    hero: { width: 56, alignItems: "center" },
    img: { width: 52, height: 52, borderRadius: RADIUS.md },
    name: {
      width: "100%",
      textAlign: "center",
      fontSize: 10,
      fontFamily: APP_FONT.medium,
      color: theme.textSecondary,
      marginTop: 3,
      writingDirection: "rtl",
    },
  });
