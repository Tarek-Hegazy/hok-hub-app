import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Modal, FlatList, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../components/shared/ScreenContainer";
import PageHeader from "../components/shared/PageHeader";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import { Image as ExpoImage } from "expo-image";
import { supabase } from "../lib/supabaseClient";
import { CACHE_KEYS } from "../lib/offlineCache";
import { readVersionedCache, refreshVersionedCache } from "../lib/datasetVersion";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { BORDER, RADIUS, TAB_BAR_HEIGHT } from "../theme/layout";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, RouteProp } from "@react-navigation/native";
import { RootStackParamList } from "../navigation/types";
import {
  BuildItem,
  computeBuildTotals,
  itemCategories,
  localized,
} from "../lib/buildTotals";
import BuildSimulatorTab from "./build/BuildSimulatorTab";

// المعدات نفس نوعها المشترك مع «محاكي البيلد»: نفس الحقول ونفس حساب المجاميع.
type Item = BuildItem;
const ar = localized;

/**
 * سطر في كارت النصيحة: عنوان صغير فوق القيمة.
 * `tone` بيحدد اللون: كسب = أخضر، تنازل = أحمر، عادي = أبيض.
 */
function AdviceLine({
  label,
  value,
  tone,
  theme,
}: {
  label: string;
  value: string;
  tone: "good" | "bad" | "plain";
  theme: ThemeColors;
}) {
  const color =
    tone === "good"
      ? theme.success
      : tone === "bad"
        ? theme.dangerDeep
        : theme.textPrimary;
  return (
    <View style={{ gap: 1 }}>
      <Text
        style={{
          color: theme.textMuted,
          fontFamily: APP_FONT.regular,
          fontSize: 10.5,
          textAlign: "right",
          writingDirection: "rtl",
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color,
          fontFamily: APP_FONT.semibold,
          fontSize: 11.5,
          lineHeight: 17,
          textAlign: "right",
          writingDirection: "rtl",
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export default function BuildCompareScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  // مقاس الخانة محسوب من عرض الشاشة نفسه، مش نسبة: النسبة كانت بتطلع
  // ٩٣٪ + المسافات ≈ عرض العمود بالظبط، وأي تقريب بيرجّعها لـ٢ في السطر.
  const { width: screenWidth } = useWindowDimensions();
  const SCREEN_PADDING = 15;
  const COLUMN_GAP = 12;
  const SLOT_GAP = 6;
  const columnWidth = (screenWidth - SCREEN_PADDING * 2 - COLUMN_GAP) / 2;
  const SLOT_SIZE = Math.floor((columnWidth - SLOT_GAP * 2) / 3);
  // مفيش داتا مدمجة: الكاش المحلي (بإصداره) بيعرض فورًا، والسيرفر بيحدّثه لو
  // الإصدار اتغيّر.
  const [items, setItems] = useState<Item[]>([]);
  const [a, setA] = useState<(Item | null)[]>(Array(6).fill(null));
  const [b, setB] = useState<(Item | null)[]>(Array(6).fill(null));
  const [pick, setPick] = useState<{ side: "a" | "b"; index: number; multi: boolean } | null>(null);
  // الاختيار المتعدد: بندوس «+» مرة واحدة ونختار الستة مع بعض. `draft` هي
  // القايمة اللي بتتبني بالترتيب، ورقم كل معدة هو مكانها في البيلد.
  const [draft, setDraft] = useState<Item[]>([]);
  // فلتر نوع المعدة جوه بيكر المقارنة — نفس شرائح شاشة المعدات، عشان يوصل
  // للمعدة اللي في دماغه بدل ما يقلّب في القايمة كلها.
  const [pickCategory, setPickCategory] = useState<string | null>(null);
  // تابين في نفس الشاشة: المقارنة (اللي كانت موجودة) والمحاكي الجديد.
  // المدخل من تاب «الأدوات» بيحدد التاب اللي تفتح عليه الشاشة.
  const route = useRoute<RouteProp<RootStackParamList, "BuildCompare">>();
  const [tab, setTab] = useState<"compare" | "sim">(route.params?.initialTab ?? "compare");

  // الكاش مغلّف بالإصدار: { v, rows }. بنعرضه فورًا، وبنسأل السيرفر عن
  // البصمة — لو نفسها مابننزّلش حاجة، ولو اتغيّرت بننزّل النسخة الجديدة
  // كاملة وبنستبدل القديمة (مش بنلمّ عليها).
  // دالة قابلة للنداء تاني عشان زرار «إعادة المحاولة» في المحاكي.
  const loadItems = useCallback(async () => {
    const cached = await readVersionedCache<Item>(CACHE_KEYS.buildCompareItems);
    if (cached?.rows.length) setItems(cached.rows);
    const result = await refreshVersionedCache<Item>({
      key: CACHE_KEYS.buildCompareItems,
      table: "equipment",
      fetchRows: async () => {
        const { data } = await supabase
          .from("equipment")
          .select("id,name,image_url,cost,attributes,category,passives,short_description");
        // أوفلاين بيرجع [] — مش بنمسح بيه اللي معانا.
        return (data as Item[]) || [];
      },
    });
    if (!result.changed) return;
    setItems(result.rows);
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  // تسخين صور المعدات مرة واحدة بعد ما الصفوف توصل: البيكر بيفتح بعدها
  // بصور من الكاش بدل ما ينزّل ٢٠٠ صورة في وش المستخدم أول مرة.
  useEffect(() => {
    const urls = items
      .slice(0, 80)
      .map((item) => item.image_url)
      .filter((url): url is string => typeof url === "string" && /^https?:/i.test(url));
    if (urls.length === 0) return;
    void ExpoImage.prefetch(urls, "memory-disk").catch(() => undefined);
  }, [items]);

  // المجاميع من lib/buildTotals — نفس الدالة اللي المحاكي بيستخدمها.
  const ta = useMemo(() => computeBuildTotals(a), [a]);
  const tb = useMemo(() => computeBuildTotals(b), [b]);

  // مفيش حالة «البيانات لسه بتتحمل» ولا «محتاج نت» على الشاشة دي: كل خانة
  // فاضية بتعرض «+» كإجراء (تفتح بيكر المعدات) بدل أي رسالة انتظار.

  const statNames = [...new Set([...ta.map.keys(), ...tb.map.keys()])];

  // ---- النصايح الكتابية ----------------------------------------------------
  // كل جملة هنا محسوبة من فرق الأرقام الفعلي بين البيلدين — مفيش نص ثابت.
  // لو البيلد لسه ناقص، الكارت بيقول كده بدل ما يخمّن.

  const round = (value: number) =>
    Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);

  // خريطة السمة → طابع اللعب، مشتقة من الأرقام اللي البيلد كسب فيها.
  const STYLE_BY_ATTRIBUTE: { match: RegExp; text: string }[] = [
    { match: /صحة|دفاع|امتصاص|استعادة الصحة/, text: "قتال طويل ومقاومة" },
    { match: /هجوم جسدي|سرعة الهجوم|حرجة/, text: "ضرر متواصل بالضربات" },
    { match: /هجوم سحري/, text: "ضرر مهارات قوي" },
    { match: /تهدئة|مانا/, text: "مهارات أكتر في نفس الوقت" },
    { match: /سرعة الحركة/, text: "تنقّل ولحاق بالهدف" },
  ];

  const adviceFor = (
    mine: typeof ta,
    theirs: typeof tb,
    cost: number,
    filled: number,
  ): string => {
    if (filled === 0) return "";
    const rows = statNames
      .map((name) => {
        const mv = mine.map.get(name);
        const tv = theirs.map.get(name);
        const pct = !!(mv?.pct || tv?.pct);
        const a = mv?.value || 0;
        const b = tv?.value || 0;
        return {
          name,
          a,
          b,
          label: `${round(a)}${pct ? "%" : ""} مقابل ${round(b)}${pct ? "%" : ""}`,
        };
      })
      .filter((row) => Math.abs(row.a - row.b) > 0.001);

    const gains = rows.filter((row) => row.a > row.b).sort((x, y) => y.a - x.a);
    const losses = rows.filter((row) => row.a < row.b).sort((x, y) => x.a - y.a);
    const names = (list: typeof rows) => list.slice(0, 2).map((row) => row.name).join(" و");
    const pairs = (list: typeof rows) => list.slice(0, 2).map((row) => row.label).join("، ");

    const parts: string[] = [];
    if (gains.length) parts.push(`أحسن في ${names(gains)}: ${pairs(gains)}.`);
    if (losses.length) parts.push(`بس هتتنازل عن ${names(losses)}: ${pairs(losses)}.`);
    if (!gains.length && !losses.length) parts.push("نفس أرقام البيلد التاني بالظبط.");

    const style = gains
      .map((row) => STYLE_BY_ATTRIBUTE.find((rule) => rule.match.test(row.name))?.text)
      .find((text) => !!text);
    if (style) parts.push(`مناسب لـ${style}.`);

    parts.push(
      cost < 2000
        ? `تجميعه رخيص وسريع (${cost}).`
        : cost < 4000
          ? `تجميعه متوسط (${cost}).`
          : `مكلف ومحتاج تجميع طويل (${cost}).`,
    );
    return parts.join(" ");
  };

  const filledA = a.filter(Boolean).length;
  const filledB = b.filter(Boolean).length;
  const adviceA = useMemo(
    () => adviceFor(ta, tb, ta.cost, filledA),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ta, tb, filledA],
  );
  const adviceB = useMemo(
    () => adviceFor(tb, ta, tb.cost, filledB),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ta, tb, filledB],
  );

  const pickCategories = useMemo(() => {
    const all = items.flatMap((item) => itemCategories(item.category));
    return [...new Set(all)];
  }, [items]);

  const pickItems = useMemo(
    () =>
      pickCategory
        ? items.filter((item) => itemCategories(item.category).includes(pickCategory))
        : items,
    [items, pickCategory],
  );

  const slots = (build: (Item | null)[], side: "a" | "b", title: string) => (
    <View style={{ flex: 1 }}>
      <Text
        style={{
          color: theme.primary,
          fontFamily: APP_FONT.bold,
          fontSize: 14,
          textAlign: "center",
          marginBottom: 4,
        }}
      >
        {title}
      </Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: SLOT_GAP,
          justifyContent: "flex-start",
        }}
      >
        {build.map((item, i) => (
          // خانة فاضية = إجراء مش رسالة: «+» واضحة بتفتح بيكر المعدات.
          <TouchableOpacity
            key={i}
            onPress={() => {
              // خانة فاضية = اختيار متعدد. خانة مليانة = تغيير المعدة دي بس.
              setDraft((side === "a" ? a : b).filter(Boolean) as Item[]);
              setPick({ side, index: i, multi: !item });
            }}
            accessibilityRole="button"
            accessibilityLabel={item ? "تغيير المعدة" : "إضافة معدة"}
            style={{
              width: SLOT_SIZE,
              height: SLOT_SIZE,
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
              <ImageWithFallback uri={item.image_url} style={{ width: "100%", height: "100%" }} />
            ) : (
              <Ionicons name="add" size={24} color={theme.primary} />
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  /**
   * سطر إحصائية: القيمة اليمين للبيلد الأول، الشمال للبيلد الثاني، والعنوان
   * في النص. لو بيلد واحد بس مليان، عمود التاني بيفضل فاضي والعنوان يفضل
   * في نص الكارت زي الموك-أب.
   */
  const statRow = (
    key: string,
    label: string,
    aText: string,
    bText: string,
    aWin: boolean,
    bWin: boolean,
  ) => (
    <View
      key={key}
      style={{
        flexDirection: "row-reverse",
        alignItems: "center",
        paddingVertical: 5,
        borderTopWidth: key === "cost" ? 0 : 1,
        borderTopColor: theme.border,
      }}
    >
      <Text
        style={{
          flex: 1,
          textAlign: "right",
          color: aWin ? theme.success : theme.textPrimary,
          fontFamily: APP_FONT.bold,
          fontSize: 13,
          writingDirection: "ltr",
        }}
      >
        {aText}
      </Text>
      <Text
        style={{
          flex: 1.5,
          textAlign: "center",
          color: theme.textPrimary,
          fontFamily: APP_FONT.semibold,
          fontSize: 12.5,
          writingDirection: "rtl",
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          flex: 1,
          textAlign: "left",
          color: bWin ? theme.success : theme.textPrimary,
          fontFamily: APP_FONT.bold,
          fontSize: 13,
          writingDirection: "ltr",
        }}
      >
        {bText}
      </Text>
    </View>
  );

  const summaryCard = (key: string, title: string, text: string, filled: number) => (
    <View
      key={key}
      style={{
        flex: 1,
        backgroundColor: theme.surface,
        borderWidth: 1,
        borderColor: theme.goldHairline,
        borderRadius: RADIUS.lg,
        paddingHorizontal: 12,
        paddingVertical: 9,
        gap: 4,
      }}
    >
      <Text
        style={{
          color: theme.primary,
          fontFamily: APP_FONT.bold,
          fontSize: 13,
          textAlign: "right",
          writingDirection: "rtl",
        }}
      >
        {title}
      </Text>
      {filled < 6 ? (
        <>
          <Text
            style={{
              color: theme.textSecondary,
              fontFamily: APP_FONT.regular,
              fontSize: 11.5,
              lineHeight: 18,
              textAlign: "right",
              writingDirection: "rtl",
            }}
          >
            كفّل البيلد عشان نلخصه
          </Text>
          <Text
            style={{
              color: theme.textMuted,
              fontFamily: APP_FONT.regular,
              fontSize: 11,
              textAlign: "right",
              writingDirection: "rtl",
            }}
          >
            {`${filled} من 6 معدات`}
          </Text>
        </>
      ) : (
        <Text
          style={{
            color: theme.textPrimary,
            fontFamily: APP_FONT.regular,
            fontSize: 11.5,
            lineHeight: 19,
            textAlign: "right",
            writingDirection: "rtl",
          }}
        >
          {text}
        </Text>
      )}
    </View>
  );

  const onlyOne = (filledA > 0 && filledB === 0) || (filledB > 0 && filledA === 0);
  const summaryCards = onlyOne
    ? [
        summaryCard(
          "one",
          "ملخص البيلد",
          filledA > 0 ? adviceA : adviceB,
          filledA > 0 ? filledA : filledB,
        ),
      ]
    : [
        summaryCard("a", "ملخص البيلد الأول", adviceA, filledA),
        summaryCard("b", "ملخص البيلد الثاني", adviceB, filledB),
      ];

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      {/* التابين بنفس شكل شرائح التطبيق: المختار ذهبي مليان، والتاني إطار. */}
      <View
        style={{
          flexDirection: "row-reverse",
          gap: 8,
          paddingHorizontal: 15,
          paddingTop: 4,
          paddingBottom: 8,
        }}
      >
        {(
          [
            { key: "compare", label: "قارن بيلدين" },
            { key: "sim", label: "محاكي" },
          ] as const
        ).map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t.label}
              style={{
                flex: 1,
                minHeight: 38,
                borderWidth: 1,
                borderColor: active ? theme.primary : theme.border,
                borderRadius: RADIUS.pill,
                backgroundColor: active ? theme.primaryFill : theme.surface,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: active ? APP_FONT.bold : APP_FONT.medium,
                  fontSize: 13,
                  color: active ? theme.onPrimaryFill : theme.textSecondary,
                  writingDirection: "rtl",
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {tab === "sim" ? (
        <BuildSimulatorTab items={items} onRetryItems={() => void loadItems()} />
      ) : (
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: SCREEN_PADDING,
          paddingTop: 2,
          paddingBottom: 28,
        }}
      >
        <View style={{ flexDirection: "row-reverse", gap: 12 }}>
          {slots(a, "a", "البيلد الأول")}
          {slots(b, "b", "البيلد الثاني")}
        </View>
        <View
          style={{
            marginTop: 12,
            backgroundColor: theme.surface,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: theme.border,
            paddingHorizontal: 14,
            paddingVertical: 4,
          }}
        >
          {statRow(
            "cost",
            "التكلفة الكلية",
            filledA ? String(ta.cost) : "",
            filledB ? String(tb.cost) : "",
            false,
            false,
          )}
          {statNames.map((name) => {
            const va = ta.map.get(name);
            const vb = tb.map.get(name);
            const fmt = (v?: { value: number; pct: boolean }) =>
              v ? `${v.value}${v.pct ? "%" : ""}` : "0";
            const av = va?.value || 0;
            const bv = vb?.value || 0;
            return statRow(
              name,
              name,
              filledA ? fmt(va) : "",
              filledB ? fmt(vb) : "",
              filledA > 0 && filledB > 0 && av > bv,
              filledA > 0 && filledB > 0 && bv > av,
            );
          })}
        </View>
        {statNames.length ? (
          <View style={{ flexDirection: "row-reverse", gap: 10, marginTop: 10 }}>
            {summaryCards}
          </View>
        ) : null}
          {!statNames.length ? (
            <Text
              style={{
                color: theme.textSecondary,
                fontFamily: APP_FONT.regular,
                textAlign: "center",
              }}
            >
              اختار معدات للبيلدين وهتظهر المقارنة هنا
            </Text>
        ) : null}
      </ScrollView>
      )}
      <Modal visible={!!pick} animationType="slide" onRequestClose={() => setPick(null)}>
        <View style={{ flex: 1, backgroundColor: theme.background }}>
          {/* نفس هيدر التطبيق الموحّد (PageHeader): سهم رجوع، عنوان بنفس مقاس
              باقي الشاشات، والخط الذهبي الرفيع — بدل عنوان ملزوق فوق. */}
          <PageHeader
            title="اختر معدة"
            leading={
              <TouchableOpacity
                onPress={() => setPick(null)}
                accessibilityRole="button"
                accessibilityLabel="رجوع"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="chevron-forward" size={26} color={theme.primary} />
              </TouchableOpacity>
            }
          />
          {/* الصف بيظهر على طول بشريحة «الكل» — عشان مايختفيش بصمت لو الداتا
              وصلت من غير تصنيفات. */}
          {(
            <View
              style={{
                flexDirection: "row-reverse",
                flexWrap: "wrap",
                gap: 8,
                paddingHorizontal: 15,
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
                      borderWidth: 1,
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
                        fontSize: 12,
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
          )}
          <FlatList
            contentContainerStyle={{
              padding: 15,
              // البادينج من تحت مربوط بالـsafe area + ارتفاع شريط التنقل مش رقم ثابت،
              // فآخر صف معدات بيقف فوق الشريط على أي جهاز.
              paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 16,
            }}
            data={pickItems}
            // القايمة دي ~٢٠٠ معدة بصورها. من غير الليمتس دي المودال كان
            // بيرسم صفوف كتير مرة واحدة، وده اللي بيعمل قفلة/إعادة تشغيل
            // للتطبيق على الأجهزة الضعيفة.
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={5}
            removeClippedSubviews
            keyExtractor={(i) => String(i.id)}
            numColumns={4}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={{ flex: 1, alignItems: "center", margin: 6 }}
                onPress={() => {
                  if (!pick) return;
                  if (pick.multi) {
                    setDraft((prev) =>
                      prev.some((x) => x.id === item.id)
                        ? prev.filter((x) => x.id !== item.id)
                        : prev.length >= 6
                          ? prev
                          : [...prev, item],
                    );
                    return;
                  }
                  const setter = pick.side === "a" ? setA : setB;
                  setter((prev) => prev.map((x, i) => (i === pick.index ? item : x)));
                  setPick(null);
                }}
              >
                <View>
                  <ImageWithFallback
                    uri={item.image_url}
                    recyclingKey={String(item.id)}
                    style={{ width: 56, height: 56, borderRadius: 14 }}
                  />
                  {pick?.multi && draft.some((x) => x.id === item.id) ? (
                    <View
                      style={{
                        position: "absolute",
                        top: -4,
                        right: -4,
                        minWidth: 20,
                        height: 20,
                        borderRadius: 10,
                        backgroundColor: theme.primary,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: 4,
                      }}
                    >
                      <Text
                        style={{
                          color: theme.onPrimaryFill,
                          fontFamily: APP_FONT.bold,
                          fontSize: 11,
                        }}
                      >
                        {draft.findIndex((x) => x.id === item.id) + 1}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  numberOfLines={2}
                  style={{
                    color: theme.textSecondary,
                    fontFamily: APP_FONT.regular,
                    fontSize: 11,
                    textAlign: "center",
                    marginTop: 4,
                  }}
                >
                  {ar(item.name)}
                </Text>
              </TouchableOpacity>
            )}
          />
          {pick?.multi ? (
            <View
              style={{
                paddingHorizontal: 15,
                paddingTop: 10,
                paddingBottom: insets.bottom + 12,
                borderTopWidth: 1,
                borderTopColor: theme.border,
                backgroundColor: theme.background,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  if (!pick) return;
                  const filled: (Item | null)[] = [
                    ...draft,
                    ...Array(Math.max(0, 6 - draft.length)).fill(null),
                  ].slice(0, 6);
                  const setter = pick.side === "a" ? setA : setB;
                  setter(filled);
                  setPick(null);
                }}
                accessibilityRole="button"
                style={{
                  backgroundColor: theme.primaryFill,
                  borderWidth: 1,
                  borderColor: theme.primary,
                  borderRadius: RADIUS.pill,
                  paddingVertical: 12,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    color: theme.onPrimaryFill,
                    fontFamily: APP_FONT.bold,
                    fontSize: 14,
                  }}
                >
                  {draft.length
                    ? `تم — ${draft.length} من 6 معدات`
                    : "تم — من غير معدات"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </Modal>
    </ScreenContainer>
  );
}
