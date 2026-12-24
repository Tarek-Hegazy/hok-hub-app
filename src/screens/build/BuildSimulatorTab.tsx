// src/screens/build/BuildSimulatorTab.tsx
//
// «محاكي البيلد» — التاب التاني جوه شاشة مقارنة البيلدات.
// تختار بطل، وتضيف لحد ست معدات، وتشوف: كل معدة بتضيف إيه، ومجموع السمات،
// وإجمالي الذهب، ونص تأثير كل معدة. ومقارنة البطل (أساسي / بالمعدات) بتظهر
// بحالة صريحة «لسه مفيش ستات أساسية» لحد ما ستات الأبطال الأساسية تتدخل،
// بدل أصفار أو أرقام مخترعة.
//
// كل القوايم من الداتابيز وقت التشغيل: الأبطال من heroes (نفس الريدكس اللي
// شاشة المواجهات بتقرأ منه)، والمعدات من equipment (نفس صفوف شاشة المقارنة،
// بنفس الكاش والإصدار). مفيش أي أريّه مكتوبة في الكود.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";

import { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes, Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import PageHeader from "../../components/shared/PageHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { arabicDigits, heroName, heroRole } from "../../lib/heroMatchups";
import { supabase } from "../../lib/supabaseClient";
import { applyItemsToHero, readHeroBaseStats, HeroStatsResult } from "../../lib/heroBaseStats";
import {
  BuildItem,
  computeBuildTotals,
  formatStat,
  itemCategories,
  itemDeltaText,
  localized,
} from "../../lib/buildTotals";

const MAX_ITEMS = 6;

/** نسبة تقليل الضرر من قيمة الدفاع. تقديرية — مش من بياناتنا، وعشان كده
 *  مكتوب جنبها «تقديري» في الواجهة. الثابت 600 هو المتعارف عليه في حساب
 *  تقليل الضرر بالدفاع؛ لو طارق أكّد ثابت تاني بنغيّره من هنا بس. */
const damageReduction = (defence: number) =>
  defence <= 0 ? 0 : Math.round((defence / (defence + 600)) * 100);

const ARMOUR_NAMES = /دفاع جسدي|دفاع سحري/;

/** ليبل صغير في رأس جدول ستات البطل. */
const styles = {
  colLabel: {
    fontFamily: APP_FONT.regular,
    fontSize: 10.5,
    textAlign: "center" as const,
    writingDirection: "rtl" as const,
  },
};

// زرار إعادة المحاولة: نفس شكل Retry اللي في LoadErrorState المشترك، لكن
// نسخة مدمجة تنفع جوه مودال البيكر (مش شاشة كاملة).
function RetryButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        flexDirection: "row-reverse",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        minHeight: 40,
        paddingHorizontal: SPACING.md,
        borderRadius: RADIUS.md,
        borderWidth: BORDER.hairline,
        borderColor: theme.primary,
        backgroundColor: theme.primaryFill,
      }}
    >
      <Ionicons name="refresh-outline" size={16} color={theme.onPrimaryFill} />
      <Text
        style={{
          color: theme.onPrimaryFill,
          fontFamily: APP_FONT.bold,
          fontSize: TYPE.label,
          writingDirection: "rtl",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function BuildSimulatorTab({
  items,
  onRetryItems,
}: {
  items: BuildItem[];
  onRetryItems?: () => void;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const dispatch = useDispatch<AppDispatch>();
  const heroes = useSelector((state: RootState) => state.heroes.data);
  const heroStatus = useSelector((state: RootState) => state.heroes.status);

  const [hero, setHero] = useState<Hero | null>(null);
  const [build, setBuild] = useState<(BuildItem | null)[]>(Array(MAX_ITEMS).fill(null));
  const [heroPicker, setHeroPicker] = useState(false);
  const [itemPicker, setItemPicker] = useState<{ index: number | null } | null>(null);
  const [search, setSearch] = useState("");
  const [pickCategory, setPickCategory] = useState<string | null>(null);
  const [draft, setDraft] = useState<BuildItem[]>([]);
  // ستات البطل الأساسية: بتتقرا لصاحب البطل المختار بس (صف واحد)، من غير ما
  // نوسّع كويري قايمة الأبطال المشترك. الحالة صريحة: بيحمل / موجودة / مفيش.
  const [statsState, setStatsState] = useState<{ loading: boolean; result: HeroStatsResult | null }>(
    { loading: false, result: null },
  );

  useEffect(() => {
    if (heroes.length === 0 && heroStatus === "idle") void dispatch(fetchHeroes(null));
  }, [dispatch, heroes.length, heroStatus]);

  useEffect(() => {
    if (!hero) {
      setStatsState({ loading: false, result: null });
      return;
    }
    let alive = true;
    setStatsState({ loading: true, result: null });
    void (async () => {
      // العمود ده ممكن مايكونش موجود في البيئة (لسه بيتضاف)، فبنمسك الخطأ
      // وبنعتبره «مفيش داتا» بدل ما الشاشة تقع.
      const { data, error } = await supabase
        .from("heroes")
        .select("id,base_stats")
        .eq("id", hero.id)
        .maybeSingle();
      if (!alive) return;
      if (error) {
        setStatsState({ loading: false, result: { state: "missing" } });
        return;
      }
      const raw = (data as { base_stats?: unknown } | null)?.base_stats ?? null;
      setStatsState({ loading: false, result: readHeroBaseStats(raw) });
    })();
    return () => {
      alive = false;
    };
  }, [hero]);

  const heroRows = useMemo(
    () => (statsState.result?.state === "ok" ? applyItemsToHero(statsState.result.stats, build) : []),
    [statsState.result, build],
  );

  // نفس حسابات شاشة المقارنة: الخانة من عرض الشاشة نفسه، مش نسبة.
  const SCREEN_PADDING = 15;
  const CARD_PADDING = SPACING.md;
  const SLOT_GAP = 4;
  const SLOT_COUNT = MAX_ITEMS;
  // الخانة بتتحسب من عرض كارت المعدات نفسه (بعد بادينج الشاشة والكارت)،
  // وإلا ٣ خانات بتعدّي عرض الكارت وتنزل ٢ في السطر.
  // الست خانات في صف واحد (قرار طارق، ٢٤ ديسمبر): الشاشة تعرض داتا أكتر،
  // وشاشة المقارنة أصلًا شايلة بيلدين في نفس المساحة.
  const slotSize = Math.floor(
    (screenWidth - SCREEN_PADDING * 2 - CARD_PADDING * 2 - SLOT_GAP * (SLOT_COUNT - 1)) /
      SLOT_COUNT,
  );

  const totals = useMemo(() => computeBuildTotals(build), [build]);
  const filled = build.filter(Boolean).length;
  const statNames = useMemo(() => [...totals.map.keys()], [totals]);

  const picked = useMemo(() => build.filter(Boolean) as BuildItem[], [build]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return heroes;
    return heroes.filter((h) => {
      const name = `${h.name?.ar ?? ""} ${h.name?.en ?? ""}`.toLowerCase();
      return name.includes(q);
    });
  }, [heroes, search]);

  const pickCategories = useMemo(() => {
    const all = items.flatMap((item) => itemCategories(item.category));
    return [...new Set(all)];
  }, [items]);

  const pickItems = useMemo(
    () =>
      pickCategory ? items.filter((item) => itemCategories(item.category).includes(pickCategory)) : items,
    [items, pickCategory],
  );

  const addItem = useCallback((item: BuildItem, index: number | null) => {
    setBuild((prev) => {
      const next = [...prev];
      const at = index === null ? next.findIndex((x) => !x) : index;
      if (at < 0) return prev;
      next[at] = item;
      return next;
    });
  }, []);

  const removeItem = useCallback((index: number) => {
    setBuild((prev) => prev.map((x, i) => (i === index ? null : x)));
  }, []);

  const card = (children: React.ReactNode, key?: string) => (
    <View
      key={key}
      style={{
        backgroundColor: theme.surface,
        borderWidth: BORDER.hairline,
        borderColor: theme.goldHairline,
        borderRadius: RADIUS.lg,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.md,
        gap: SPACING.sm,
      }}
    >
      {children}
    </View>
  );

  const sectionTitle = (text: string) => (
    <Text
      style={{
        color: theme.primary,
        fontFamily: APP_FONT.bold,
        fontSize: TYPE.sub,
        textAlign: "right",
        writingDirection: "rtl",
      }}
    >
      {text}
    </Text>
  );

  // كارت البطل بره السكرول: بيفضل مثبّت فوق وانت بتنزل في المعدات
  // والستات، فمش بتوه عن البطل اللي بتظبط بيلده.
  const heroCard = card(

          <>
            <TouchableOpacity
              onPress={() => {
                setSearch("");
                setHeroPicker(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={hero ? "تغيير البطل" : "اختار البطل"}
              style={{ flexDirection: "row-reverse", alignItems: "center", gap: SPACING.md }}
            >
              {hero ? (
                <ImageWithFallback
                  uri={hero.image_url}
                  style={{ width: 52, height: 52, borderRadius: RADIUS.md }}
                />
              ) : (
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: RADIUS.md,
                    borderWidth: BORDER.control,
                    borderStyle: "dashed",
                    borderColor: theme.primary + "A6",
                    backgroundColor: theme.primary + "14",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="person-outline" size={22} color={theme.primary} />
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{
                    color: theme.textMuted,
                    fontFamily: APP_FONT.regular,
                    fontSize: TYPE.caption,
                    textAlign: "right",
                    writingDirection: "rtl",
                  }}
                >
                  البطل
                </Text>
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={{
                    color: hero ? theme.textPrimary : theme.textSecondary,
                    fontFamily: APP_FONT.bold,
                    fontSize: TYPE.body + 1,
                    textAlign: "right",
                    writingDirection: "rtl",
                  }}
                >
                  {hero ? heroName(hero) : "اختار البطل"}
                </Text>
                {hero ? (
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={{
                      color: theme.textMuted,
                      fontFamily: APP_FONT.regular,
                      fontSize: TYPE.caption + 1,
                      textAlign: "right",
                      writingDirection: "rtl",
                    }}
                  >
                    {heroRole(hero)}
                  </Text>
                ) : null}
              </View>
              <Ionicons name="chevron-back" size={18} color={theme.textMuted} />
            </TouchableOpacity>
          </>,
        );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: SCREEN_PADDING, paddingTop: 6, paddingBottom: 8 }}>
        {heroCard}
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: SCREEN_PADDING,
          paddingTop: 6,
          paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 24,
          gap: 10,
        }}
      >
        {/* ٢. المعدات */}
        {card(
          <>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" }}>
              {sectionTitle("المعدات")}
              <Text
                style={{
                  color: theme.textMuted,
                  fontFamily: APP_FONT.regular,
                  fontSize: TYPE.caption,
                  writingDirection: "rtl",
                }}
              >
                {`\u2066${arabicDigits(filled)}\u2069 من \u2066${arabicDigits(MAX_ITEMS)}\u2069`}
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: SLOT_GAP, justifyContent: "space-between" }}>
              {build.map((item, i) => (
                <TouchableOpacity
                  key={i}
                  onPress={() => {
                    if (item) removeItem(i);
                    else {
                      setDraft(picked);
                      setPickCategory(null);
                      setItemPicker({ index: i });
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={item ? `شيل ${localized(item.name)}` : "إضافة معدة"}
                  style={{
                    width: slotSize,
                    height: slotSize,
                    borderRadius: RADIUS.md,
                    borderWidth: item ? BORDER.hairline : BORDER.control,
                    borderStyle: item ? "solid" : "dashed",
                    borderColor: item ? theme.primary : theme.primary + "A6",
                    backgroundColor: item ? theme.surface : theme.primary + "14",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  {item ? (
                    <>
                      <ImageWithFallback uri={item.image_url} style={{ width: "100%", height: "100%" }} />
                      <View
                        style={{
                          position: "absolute",
                          top: 1,
                          left: 1,
                          width: 15,
                          height: 15,
                          borderRadius: 8,
                          backgroundColor: "rgba(0,0,0,0.55)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons name="close" size={10} color={theme.cream} />
                      </View>
                    </>
                  ) : (
                    <Ionicons name="add" size={24} color={theme.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
            {filled < MAX_ITEMS ? (
              <TouchableOpacity
                onPress={() => {
                  setDraft(picked);
                  setPickCategory(null);
                  setItemPicker({ index: null });
                }}
                accessibilityRole="button"
                style={{
                  borderWidth: BORDER.hairline,
                  borderColor: theme.primary + "A6",
                  borderRadius: RADIUS.pill,
                  paddingVertical: 8,
                  minHeight: 36,
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "row-reverse",
                  gap: 6,
                }}
              >
                <Ionicons name="add" size={16} color={theme.primary} />
                <Text style={{ color: theme.primary, fontFamily: APP_FONT.semibold, fontSize: TYPE.label, writingDirection: "rtl" }}>
                  ضيف معدات
                </Text>
              </TouchableOpacity>
            ) : null}
          </>,
        )}

        {/* ٣. المجاميع */}
        {card(
          <>
            <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" }}>
              {sectionTitle("المجموع")}
              <View style={{ alignItems: "flex-start" }}>
                <Text
                  style={{
                    color: theme.textMuted,
                    fontFamily: APP_FONT.regular,
                    fontSize: TYPE.caption,
                    textAlign: "right",
                    writingDirection: "rtl",
                  }}
                >
                  إجمالي الذهب
                </Text>
                <Text style={{ color: theme.primary, fontFamily: APP_FONT.bold, fontSize: TYPE.section, writingDirection: "ltr" }}>
                  {filled ? String(totals.cost) : "—"}
                </Text>
              </View>
            </View>
            {statNames.length === 0 ? (
              <Text
                style={{
                  color: theme.textSecondary,
                  fontFamily: APP_FONT.regular,
                  fontSize: TYPE.label,
                  textAlign: "right",
                  writingDirection: "rtl",
                }}
              >
                ضيف معدات وهتظهر سماتها مجمّعة هنا
              </Text>
            ) : (
              <View style={{ borderTopWidth: BORDER.hairline, borderTopColor: theme.border }}>
                {statNames.map((name) => {
                  const v = totals.map.get(name);
                  const armour = ARMOUR_NAMES.test(name);
                  return (
                    <View
                      key={name}
                      style={{
                        flexDirection: "row-reverse",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingVertical: 6,
                        borderBottomWidth: BORDER.hairline,
                        borderBottomColor: theme.border,
                      }}
                    >
                      <Text
                        style={{
                          color: theme.textPrimary,
                          fontFamily: APP_FONT.medium,
                          fontSize: TYPE.label,
                          textAlign: "right",
                          writingDirection: "rtl",
                        }}
                      >
                        {name}
                      </Text>
                      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
                        {armour && v ? (
                          <Text
                            style={{
                              color: theme.textMuted,
                              fontFamily: APP_FONT.regular,
                              fontSize: TYPE.caption,
                              writingDirection: "rtl",
                            }}
                          >
                            {`تقليل ضرر تقديري ${arabicDigits(damageReduction(v.value))}٪`}
                          </Text>
                        ) : null}
                        <Text
                          style={{
                            color: theme.success,
                            fontFamily: APP_FONT.bold,
                            fontSize: TYPE.body,
                            writingDirection: "ltr",
                          }}
                        >
                          {formatStat(v)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>,
        )}

        {/* ٤. تأثير كل معدة */}
        {card(
          <>
            {sectionTitle("تأثير المعدات")}
            {picked.length === 0 ? (
              <Text
                style={{
                  color: theme.textSecondary,
                  fontFamily: APP_FONT.regular,
                  fontSize: TYPE.label,
                  textAlign: "right",
                  writingDirection: "rtl",
                }}
              >
                كل معدة بتضيفها هيتكتب هنا تأثيرها وزيادتها
              </Text>
            ) : (
              picked.map((item, i) => {
                const delta = itemDeltaText(item);
                const passives = (item.passives || []).filter(
                  (p) => localized(p.description) || localized(p.name),
                );
                return (
                  <View
                    key={`${item.id}-${i}`}
                    style={{
                      borderTopWidth: i === 0 ? 0 : BORDER.hairline,
                      borderTopColor: theme.border,
                      paddingTop: i === 0 ? 0 : SPACING.sm,
                      gap: 3,
                    }}
                  >
                    <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm }}>
                      <ImageWithFallback
                        uri={item.image_url}
                        style={{ width: 34, height: 34, borderRadius: RADIUS.sm }}
                      />
                      <Text
                        style={{
                          flex: 1,
                          color: theme.textPrimary,
                          fontFamily: APP_FONT.bold,
                          fontSize: TYPE.label + 0.5,
                          textAlign: "right",
                          writingDirection: "rtl",
                        }}
                      >
                        {localized(item.name)}
                      </Text>
                      <Text
                        style={{
                          color: theme.primary,
                          fontFamily: APP_FONT.semibold,
                          fontSize: TYPE.label,
                          writingDirection: "ltr",
                        }}
                      >
                        {item.cost ? String(item.cost) : ""}
                      </Text>
                    </View>
                    {delta ? (
                      <Text
                        style={{
                          color: theme.textSecondary,
                          fontFamily: APP_FONT.regular,
                          fontSize: TYPE.caption + 0.5,
                          lineHeight: 16,
                          textAlign: "right",
                          writingDirection: "rtl",
                        }}
                      >
                        {delta}
                      </Text>
                    ) : null}
                    {passives.map((p, pi) => (
                      <View key={pi} style={{ gap: 1 }}>
                        {localized(p.name) ? (
                          <Text
                            style={{
                              color: theme.primary,
                              fontFamily: APP_FONT.semibold,
                              fontSize: TYPE.caption,
                              textAlign: "right",
                              writingDirection: "rtl",
                            }}
                          >
                            {localized(p.name)}
                          </Text>
                        ) : null}
                        <Text
                          style={{
                            color: theme.textMuted,
                            fontFamily: APP_FONT.regular,
                            fontSize: TYPE.caption + 0.5,
                            lineHeight: 16,
                            textAlign: "right",
                            writingDirection: "rtl",
                          }}
                        >
                          {localized(p.description)}
                        </Text>
                      </View>
                    ))}
                  </View>
                );
              })
            )}
          </>,
        )}

        {/* ٥. مقارنة البطل — الأساسي مقابل بالمعدات */}
        {card(
          <>
            {sectionTitle("البطل: الأساسي مقابل بالمعدات")}
            {!hero ? (
              <Text
                style={{
                  color: theme.textSecondary,
                  fontFamily: APP_FONT.regular,
                  fontSize: TYPE.label,
                  textAlign: "right",
                  writingDirection: "rtl",
                }}
              >
                اختار البطل عشان تشوف ستاته الأساسية جنب المعدات
              </Text>
            ) : statsState.loading ? (
              <View style={{ paddingVertical: SPACING.md, alignItems: "center" }}>
                <ActivityIndicator color={theme.primary} />
              </View>
            ) : statsState.result?.state === "ok" ? (
              <View style={{ gap: 2 }}>
                <View
                  style={{
                    flexDirection: "row-reverse",
                    alignItems: "center",
                    paddingBottom: 4,
                    borderBottomWidth: BORDER.hairline,
                    borderBottomColor: theme.border,
                  }}
                >
                  <Text style={[styles.colLabel, { flex: 1.6, color: theme.textMuted }]}>الستات</Text>
                  <Text style={[styles.colLabel, { flex: 1, color: theme.textMuted }]}>الأساسي</Text>
                  <Text style={[styles.colLabel, { flex: 1.2, color: theme.textMuted }]}>بالمعدات</Text>
                </View>
                {heroRows.map((row) => (
                  <View
                    key={row.key}
                    style={{
                      flexDirection: "row-reverse",
                      alignItems: "center",
                      paddingVertical: 5,
                      borderBottomWidth: BORDER.hairline,
                      borderBottomColor: theme.border,
                    }}
                  >
                    <View style={{ flex: 1.6 }}>
                      <Text
                        style={{
                          color: theme.textPrimary,
                          fontFamily: APP_FONT.medium,
                          fontSize: TYPE.label,
                          textAlign: "right",
                          writingDirection: "rtl",
                        }}
                      >
                        {row.key === "resource" && statsState.result?.state === "ok" && statsState.result.stats.resourceName
                          ? `أقصى ${statsState.result.stats.resourceName}`
                          : row.label}
                      </Text>
                      {row.reductionPct !== null && row.reductionPct !== undefined ? (
                        <Text
                          style={{
                            color: theme.textMuted,
                            fontFamily: APP_FONT.regular,
                            fontSize: TYPE.caption,
                            textAlign: "right",
                            writingDirection: "rtl",
                          }}
                        >
                          {`تقليل ضرر ${arabicDigits(row.reductionPct)}٪`}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={{
                        flex: 1,
                        textAlign: "center",
                        color: theme.textSecondary,
                        fontFamily: APP_FONT.medium,
                        fontSize: TYPE.label,
                        writingDirection: "ltr",
                      }}
                    >
                      {row.percent ? `${row.base}%` : String(row.base)}
                    </Text>
                    <View style={{ flex: 1.2, alignItems: "flex-start" }}>
                      <Text
                        style={{
                          color: row.itemsDelta ? theme.success : theme.textPrimary,
                          fontFamily: APP_FONT.bold,
                          fontSize: TYPE.body,
                          writingDirection: "ltr",
                        }}
                      >
                        {row.percent ? `${row.base}%` : String(row.total)}
                      </Text>
                      {row.itemsDelta ? (
                        <Text
                          style={{
                            color: theme.textMuted,
                            fontFamily: APP_FONT.regular,
                            fontSize: TYPE.caption,
                            writingDirection: "ltr",
                          }}
                        >
                          {`${row.itemsDelta > 0 ? "+" : ""}${row.itemsDelta}${row.percent ? "%" : ""}`}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
                {statsState.result?.state === "ok" && statsState.result.stats.attackRange ? (
                  <Text
                    style={{
                      color: theme.textMuted,
                      fontFamily: APP_FONT.regular,
                      fontSize: TYPE.caption + 0.5,
                      textAlign: "right",
                      writingDirection: "rtl",
                      paddingTop: 6,
                    }}
                  >
                    {`مدى الهجوم: ${statsState.result.stats.attackRange}`}
                  </Text>
                ) : null}
              </View>
            ) : (
              <View
                style={{
                  borderWidth: BORDER.hairline,
                  borderColor: theme.border,
                  borderRadius: RADIUS.md,
                  paddingVertical: SPACING.md,
                  paddingHorizontal: SPACING.sm,
                  gap: 4,
                  alignItems: "center",
                }}
              >
                <Ionicons name="information-circle-outline" size={20} color={theme.textMuted} />
                <Text
                  style={{
                    color: theme.textPrimary,
                    fontFamily: APP_FONT.semibold,
                    fontSize: TYPE.body,
                    textAlign: "center",
                    writingDirection: "rtl",
                  }}
                >
                  {statsState.result?.state === "no_published"
                    ? "مفيش ستات منشورة للبطل ده"
                    : "لسه مفيش ستات أساسية"}
                </Text>
                <Text
                  style={{
                    color: theme.textSecondary,
                    fontFamily: APP_FONT.regular,
                    fontSize: TYPE.caption + 0.5,
                    lineHeight: 17,
                    textAlign: "center",
                    writingDirection: "rtl",
                  }}
                >
                  {statsState.result?.state === "no_published"
                    ? "البطل ده مالوش ستات أساسية منشورة في أي مصدر، فمفيش «قبل وبعد» نعرضه. اللي فوق هو مجموع المعدات بس."
                    : "ستات البطل الأساسية لسه ماتحمّلتش للبطل ده، فمقارنة «قبل وبعد» هتظهر أول ما الداتا توصل. اللي فوق هو مجموع المعدات بس."}
                </Text>
              </View>
            )}
          </>,
        )}
      </ScrollView>

      {/* بيكر البطل */}
      <Modal visible={heroPicker} animationType="slide" onRequestClose={() => setHeroPicker(false)}>
        <View style={{ flex: 1, backgroundColor: theme.background }}>
          <PageHeader
            title="اختار البطل"
            leading={
              <TouchableOpacity
                onPress={() => setHeroPicker(false)}
                accessibilityRole="button"
                accessibilityLabel="رجوع"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="chevron-forward" size={26} color={theme.primary} />
              </TouchableOpacity>
            }
          />
          <View style={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: SPACING.sm }}>
            <View
              style={{
                flexDirection: "row-reverse",
                alignItems: "center",
                gap: SPACING.sm,
                borderWidth: BORDER.hairline,
                borderColor: theme.border,
                borderRadius: RADIUS.pill,
                paddingHorizontal: SPACING.md,
                minHeight: 40,
              }}
            >
              <Ionicons name="search" size={16} color={theme.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="دور على بطل"
                placeholderTextColor={theme.textMuted}
                accessibilityLabel="بحث عن بطل"
                style={{
                  flex: 1,
                  color: theme.textPrimary,
                  fontFamily: APP_FONT.regular,
                  fontSize: TYPE.body,
                  textAlign: "right",
                  writingDirection: "rtl",
                  paddingVertical: 8,
                }}
              />
            </View>
          </View>
          <FlatList
            data={searchResults}
            keyExtractor={(h) => String(h.id)}
            numColumns={4}
            initialNumToRender={16}
            maxToRenderPerBatch={16}
            windowSize={5}
            contentContainerStyle={{ padding: SCREEN_PADDING, paddingBottom: insets.bottom + 16 }}
            ListEmptyComponent={
              <View style={{ alignItems: "center", gap: SPACING.sm, paddingVertical: SPACING.lg }}>
                <Text
                  style={{
                    color: theme.textSecondary,
                    fontFamily: APP_FONT.regular,
                    fontSize: TYPE.label,
                    textAlign: "center",
                    writingDirection: "rtl",
                  }}
                >
                  {search.trim()
                    ? "مفيش بطل بالاسم ده"
                    : heroStatus === "loading"
                      ? "بنحمّل الأبطال…"
                      : "قايمة الأبطال مش جاية"}
                </Text>
                {!search.trim() && heroStatus !== "loading" ? (
                  <RetryButton
                    label="إعادة المحاولة"
                    onPress={() => void dispatch(fetchHeroes(null))}
                  />
                ) : null}
              </View>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={{ flex: 1, alignItems: "center", margin: 6 }}
                onPress={() => {
                  setHero(item);
                  setHeroPicker(false);
                }}
                accessibilityRole="button"
                accessibilityLabel={heroName(item)}
              >
                <ImageWithFallback
                  uri={item.image_url}
                  style={{ width: 56, height: 56, borderRadius: RADIUS.md }}
                />
                <Text
                  numberOfLines={2}
                  style={{
                    color: theme.textSecondary,
                    fontFamily: APP_FONT.regular,
                    fontSize: TYPE.caption,
                    textAlign: "center",
                    marginTop: 4,
                  }}
                >
                  {heroName(item)}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>

      {/* بيكر المعدات — نفس شرائح شاشة المعدات */}
      <Modal visible={!!itemPicker} animationType="slide" onRequestClose={() => setItemPicker(null)}>
        <View style={{ flex: 1, backgroundColor: theme.background }}>
          <PageHeader
            title="اختار معدة"
            leading={
              <TouchableOpacity
                onPress={() => setItemPicker(null)}
                accessibilityRole="button"
                accessibilityLabel="رجوع"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="chevron-forward" size={26} color={theme.primary} />
              </TouchableOpacity>
            }
          />
          <View
            style={{
              flexDirection: "row-reverse",
              flexWrap: "wrap",
              gap: 8,
              paddingHorizontal: SCREEN_PADDING,
              paddingBottom: 10,
            }}
          >
            {[null, ...pickCategories].map((category) => {
              const active = pickCategory === category;
              return (
                <TouchableOpacity
                  key={category ?? "all"}
                  onPress={() => setPickCategory(category)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={{
                    borderWidth: BORDER.hairline,
                    borderColor: active ? theme.primary : theme.border,
                    borderRadius: RADIUS.pill,
                    backgroundColor: active ? theme.primaryFill : theme.surface,
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    minHeight: 34,
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: active ? APP_FONT.bold : APP_FONT.medium,
                      fontSize: TYPE.label,
                      color: active ? theme.onPrimaryFill : theme.textSecondary,
                      writingDirection: "rtl",
                    }}
                  >
                    {category ?? "الكل"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <FlatList
            data={pickItems}
            keyExtractor={(i) => String(i.id)}
            numColumns={4}
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={5}
            removeClippedSubviews
            contentContainerStyle={{ padding: SCREEN_PADDING, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 16 }}
            ListEmptyComponent={
              <View style={{ alignItems: "center", gap: SPACING.sm, paddingVertical: SPACING.lg }}>
                <Text
                  style={{
                    color: theme.textSecondary,
                    fontFamily: APP_FONT.regular,
                    fontSize: TYPE.label,
                    textAlign: "center",
                    writingDirection: "rtl",
                  }}
                >
                  {pickCategory ? "مفيش معدات في التصنيف ده" : "قايمة المعدات مش جاية"}
                </Text>
                {!pickCategory && onRetryItems ? (
                  <RetryButton label="إعادة المحاولة" onPress={onRetryItems} />
                ) : null}
              </View>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={{ flex: 1, alignItems: "center", margin: 6 }}
                onPress={() => {
                  const at = itemPicker?.index ?? null;
                  addItem(item, at);
                  setItemPicker(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={localized(item.name)}
              >
                <ImageWithFallback
                  uri={item.image_url}
                  recyclingKey={String(item.id)}
                  style={{ width: 56, height: 56, borderRadius: RADIUS.md }}
                />
                <Text
                  numberOfLines={2}
                  style={{
                    color: theme.textSecondary,
                    fontFamily: APP_FONT.regular,
                    fontSize: TYPE.caption,
                    textAlign: "center",
                    marginTop: 4,
                  }}
                >
                  {localized(item.name)}
                </Text>
                <Text
                  style={{
                    color: theme.primary,
                    fontFamily: APP_FONT.semibold,
                    fontSize: TYPE.caption,
                    writingDirection: "ltr",
                  }}
                >
                  {item.cost ? String(item.cost) : ""}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}
