import React, { useEffect, useMemo, useState } from "react";
import { incrementView } from "../../lib/viewCounters";
import { formatDate } from "../../lib/format";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import ShareFloatingButton from "../../components/share/ShareFloatingButton";
import SharePosterModal from "../../share/SharePosterModal";
import { useSharePoster } from "../../share/useSharePoster";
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

import { RADIUS } from "../../theme/layout";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabaseClient";
import { cachedFetch } from "../../lib/ttlCache";
import { SITE_ORIGIN } from "../../config/site";

// قايمة التير بقت من مصدر حقيقي (hokstats) لكل مسار على حدة، مش مستنتجة من
// قايمة الأبطال. الملف بيتحدّث من sync/tier_list.py.
const BUNDLED_TIER_LIST = require("../../../assets/data/tier-list.json");

const TIERS = ["S", "A", "B", "C", "D", "F"];

/** صف تير واحد: اسم التيير + أبطاله. */
type TierRow = { tier: string; list: Hero[] };

const LANE_TABS: Array<{ key: string; label: string }> = [
  { key: "clash", label: "كلاش" },
  { key: "jungle", label: "الغابة" },
  { key: "mid", label: "الأوسط" },
  { key: "farm", label: "الحصاد" },
  { key: "roam", label: "التجوال" },
];

export default function TierListScreen() {
  // مشاركة التيير ليست كبوستر.
  const share = useSharePoster({
    title: "تيير ليست",
    subtitle: "ترتيب أبطال هوك حسب المستوى",
    tagline: "جرّب تيير ليست هوك هاب",
    // كرتين بس: الأول الهيدر والتابات والفلاتر و S و A، والتاني B و C كاملين
    // (طلب طارق ٢٧ ديسمبر).
    cardTarget: 2,
  });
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
  const [laneKey, setLaneKey] = useState<string>(LANE_TABS[0].key);
  const [tierData, setTierData] = useState<any>(BUNDLED_TIER_LIST);
  // القايمة بقت في جدول tier_lists وبتتحدّث مع السحب الأسبوعي؛ الملف في
  // الريبو بقى احتياطي بس لو الجدول فاضي (أول تشغيل أو النت مقطوع).
  useEffect(() => {
    let cancelled = false;
    // جدول tier_lists مالوش رقم نسخة على السيرفر، فبيتقرا بوقت صلاحية (٦ ساعات)
    // بدل ما يتنزّل كامل (26.7 ك.ب) مع كل فتحة للشاشة.
    void cachedFetch<Array<Record<string, any>>>(
      "tier-lists",
      6 * 60 * 60 * 1000,
      async () => {
        const { data } = await supabase
          .from("tier_lists")
          .select("lane,lane_name_ar,tier,hero_id,position,source_updated")
          .order("position", { ascending: true });
        return (data ?? []) as Array<Record<string, any>>;
      },
    )
      .then((data) => {
        if (cancelled || !data || data.length === 0) return;
        const lanes = new Map<string, any>();
        let sourceUpdated: string | null = null;
        for (const row of data) {
          const key = String(row.lane);
          const lane = lanes.get(key) || {
            key,
            name_ar: row.lane_name_ar || "",
            name_en: "",
            tiers: [] as any[],
          };
          lanes.set(key, lane);
          if (!sourceUpdated && row.source_updated) sourceUpdated = String(row.source_updated);
          let tierBlock = lane.tiers.find((block: any) => block.tier === row.tier);
          if (!tierBlock) {
            tierBlock = { tier: String(row.tier), heroes: [] as any[] };
            lane.tiers.push(tierBlock);
          }
          tierBlock.heroes.push({ hero_id: String(row.hero_id), position: row.position });
        }
        const order = ["clash", "jungle", "mid", "farm", "roam"];
        const ordered = [...lanes.values()].sort(
          (a, b) => order.indexOf(a.key) - order.indexOf(b.key),
        );
        for (const lane of ordered) {
          lane.tiers.sort((a: any, b: any) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
        }
        setTierData({ lanes: ordered, source_updated: sourceUpdated });
      });

    fetch(`${SITE_ORIGIN}/data/tier-list.json`, { headers: { accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (!cancelled && payload && Array.isArray(payload.lanes)) {
          setTierData((current: any) =>
            current && Array.isArray(current.lanes) && current.lanes.length ? current : payload,
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    incrementView("tier_list");
    // آخر تحديث للداتا من مخزن الأبطال اللي محمّل أصلًا — من غير أي طلب.
    // قبل كده كان بيتبعت استعلام للسيرفر عشان صف واحد.
    const newest = heroes.reduce<string | null>((latest, hero) => {
      const stamp = hero.updated_at ?? null;
      if (!stamp) return latest;
      return !latest || Date.parse(stamp) > Date.parse(latest) ? stamp : latest;
    }, null);
    if (!newest) return;
    const date = new Date(newest);
    if (!Number.isNaN(date.getTime())) setLastUpdated(formatDate(date));
  }, [heroes]);
  const laneOf = (h: Hero) => {
    try {
      const r = typeof h.role === "string" ? JSON.parse(h.role) : h.role;
      return (r?.all || [r?.ar]).join(" ");
    } catch {
      return "";
    }
  };
  // قايمة المصدر للمسار المختار: بنحوّل hero_id لصف البطل اللي في الستور.
  const sourceTiers = useMemo(() => {
    const laneData = (tierData?.lanes || []).find((item: any) => item.key === laneKey);
    if (!laneData || !Array.isArray(laneData.tiers)) return null;
    const byId = new Map(heroes.map((h) => [String(h.id), h]));
    const tiers = laneData.tiers
      .map((entry: any) => ({
        tier: String(entry.tier),
        list: (entry.heroes || [])
          .map((hero: any) => byId.get(String(hero.hero_id)))
          .filter((hero: Hero | undefined): hero is Hero => !!hero),
      }))
      .filter((entry: any) => entry.list.length > 0);
    return tiers.length ? tiers : null;
  }, [tierData, laneKey, heroes]);

  // التييرات اللي فيها أبطال فعلًا: من المصدر لو موجود، وإلا من بيانات الأبطال.
  const tiersWithHeroes = useMemo<TierRow[]>(() => {
    const base: TierRow[] =
      sourceTiers ??
      TIERS.map((tier) => ({
        tier,
        list: heroes.filter(
          (h: Hero) =>
            (h.tier || "").toUpperCase() === tier && (lane === "الكل" || laneOf(h).includes(lane)),
        ),
      })).filter((entry) => entry.list.length > 0);
    return base.filter((entry) => tierFilter === null || entry.tier === tierFilter);
  }, [sourceTiers, heroes, lane, tierFilter]);
  const shownTiers = tiersWithHeroes.slice(0, visibleTiers);

  // لو المحتوى المعروض أصغر من الشاشة (تير واحد أو فلتر ضيق) مفيش تمرير،
  // فبنعرض باقي التييرات على طول بدل ما الشاشة تفضل نصها فاضي.
  useEffect(() => {
    if (viewportH > 0 && contentH > 0 && contentH <= viewportH + 40) {
      setVisibleTiers((count) => (count < tiersWithHeroes.length ? tiersWithHeroes.length : count));
    }
  }, [viewportH, contentH, tiersWithHeroes.length]);

  return (
    <View
      ref={share.contentRef}
      collapsable={false}
      onLayout={share.onContentLayout}
      style={{ flex: 1 }}
    >
      <ScrollView
        onLayout={(event) => setViewportH(event.nativeEvent.layout.height)}
        contentContainerStyle={styles.container}
        scrollEventThrottle={32}
        onContentSizeChange={(_width, height) => setContentH(height)}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
          const nearBottom = contentOffset.y + layoutMeasurement.height >= contentSize.height - 400;
          if (nearBottom) {
            setVisibleTiers((count) => (count < tiersWithHeroes.length ? count + 1 : count));
          }
        }}
      >
        <View style={styles.headRow}>
          <Text style={styles.subtitle}>
            ترتيب الأبطال حسب قوة الموسم الحالي، ويتحدث مع تحديث بيانات اللعبة.
          </Text>
          {lastUpdated ? <Text style={styles.lastUpdated}>آخر تحديث: {lastUpdated}</Text> : null}
        </View>
        {/* تابات المسارات الخمسة: كل تاب بياخد تيراته من مصدره. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.laneTabsScroll}
          contentContainerStyle={styles.laneTabs}
        >
          {LANE_TABS.map((tab) => {
            const active = tab.key === laneKey;
            return (
              <TouchableOpacity
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setLaneKey(tab.key);
                  setVisibleTiers(1);
                }}
                style={[styles.laneTab, active && styles.laneTabActive]}
              >
                <Text style={[styles.laneTabText, active && styles.laneTabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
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
            message="تعذر تحميل الأبطال. حاول مرة أخرى."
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
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />
    </View>
  );
}
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    // نفس حل شرايط البيلد: قلب أفقي على الـScrollView + قلب تاني على كل تاب.
    // قبل كده كان row-reverse والـoffset صفر عند الشمال، فأول تاب («مواجهة»)
    // كان مقطوع عند الحد اليمين. دلوقتي الصف بيبدأ من اليمين وأول تاب كامل
    // باين، والسحب من اليمين للشمال بيكشف الباقي.
    laneTabsScroll: {
      flexGrow: 0,
      transform: [{ scaleX: -1 }],
    },
    laneTabs: {
      gap: 8,
      paddingBottom: 10,
      flexDirection: "row",
    },
    laneTab: {
      transform: [{ scaleX: -1 }],
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    laneTabActive: {
      // الحالة المختارة بتاخد الاتنين من الثيم (خلفية + لون النص عليها) —
      // مش primary لوحده.
      backgroundColor: theme.selectedFill,
      borderColor: theme.selectedFill,
    },
    laneTabText: {
      // كان APP_FONT (أوبجكت) — وده اللي كان بيوقّع الشاشة كلها على الويب
      // وأندرويد: TypeError: i.indexOf is not a function.
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      color: theme.textSecondary,
    },
    laneTabTextActive: {
      color: theme.onSelectedFill,
      fontFamily: APP_FONT.bold,
    },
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
    badgeCompact: {
      width: 26,
      alignSelf: "stretch",
      borderTopLeftRadius: RADIUS.card,
      borderBottomLeftRadius: RADIUS.card,
    },
    badgeTextCompact: { fontSize: 13, lineHeight: 15 },
    stripScroll: { flex: 1 },
    // الشريط الأفقي بيتسحب ناحية الشمال (اتجاه طبيعي) بدل ما يتسحب بالعكس.
    strip: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 10,
    },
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
