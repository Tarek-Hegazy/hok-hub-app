import React, { useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Modal, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../components/shared/ScreenContainer";
import PageHeader from "../components/shared/PageHeader";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import { supabase } from "../lib/supabaseClient";
import { CACHE_KEYS } from "../lib/offlineCache";
import { readVersionedCache, refreshVersionedCache } from "../lib/datasetVersion";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { BORDER, RADIUS, TAB_BAR_HEIGHT } from "../theme/layout";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { displayAttributeName } from "../lib/attributeNames";

type LocalizedName = string | { ar?: string; en?: string } | null;
type ItemAttribute = { name?: LocalizedName; value?: string | number | null };
type Item = {
  id: string;
  name: LocalizedName;
  image_url?: string;
  cost?: number;
  attributes?: ItemAttribute[];
};
const ar = (v: LocalizedName | undefined) => (typeof v === "string" ? v : (v?.ar ?? v?.en ?? ""));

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
      ? theme.successBright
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
  // مفيش داتا مدمجة: الكاش المحلي (بإصداره) بيعرض فورًا، والسيرفر بيحدّثه لو
  // الإصدار اتغيّر.
  const [items, setItems] = useState<Item[]>([]);
  const [a, setA] = useState<(Item | null)[]>(Array(6).fill(null));
  const [b, setB] = useState<(Item | null)[]>(Array(6).fill(null));
  const [pick, setPick] = useState<{ side: "a" | "b"; index: number } | null>(null);

  useEffect(() => {
    // الكاش مغلّف بالإصدار: { v, rows }. بنعرضه فورًا، وبنسأل السيرفر عن
    // البصمة — لو نفسها مابننزّلش حاجة، ولو اتغيّرت بننزّل النسخة الجديدة
    // كاملة وبنستبدل القديمة (مش بنلمّ عليها).
    let alive = true;
    void (async () => {
      const cached = await readVersionedCache<Item>(CACHE_KEYS.buildCompareItems);
      if (!alive) return;
      if (cached?.rows.length) setItems(cached.rows);
      const result = await refreshVersionedCache<Item>({
        key: CACHE_KEYS.buildCompareItems,
        table: "equipment",
        fetchRows: async () => {
          const { data } = await supabase
            .from("equipment")
            .select("id,name,image_url,cost,attributes");
          // أوفلاين بيرجع [] — مش بنمسح بيه اللي معانا.
          return (data as Item[]) || [];
        },
      });
      if (!alive || !result.changed) return;
      setItems(result.rows);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const totals = (build: (Item | null)[]) => {
    const map = new Map<string, { value: number; pct: boolean }>();
    let cost = 0;
    build.forEach((item) => {
      if (!item) return;
      cost += item.cost || 0;
      (item.attributes || []).forEach((attr) => {
        const name = displayAttributeName(ar(attr.name));
        const raw = String(attr.value || "");
        const num = parseFloat(raw.replace(/[^0-9.-]/g, "")) || 0;
        const cur = map.get(name) || { value: 0, pct: raw.includes("%") };
        cur.value += num;
        map.set(name, cur);
      });
    });
    return { map, cost };
  };
  const ta = useMemo(() => totals(a), [a]);
  const tb = useMemo(() => totals(b), [b]);

  // مفيش حالة «البيانات لسه بتتحمل» ولا «محتاج نت» على الشاشة دي: كل خانة
  // فاضية بتعرض «+» كإجراء (تفتح بيكر المعدات) بدل أي رسالة انتظار.

  const statNames = [...new Set([...ta.map.keys(), ...tb.map.keys()])];

  // ---- النصايح الكتابية ----------------------------------------------------
  // كل جملة هنا محسوبة من فرق الأرقام الفعلي بين البيلدين — مفيش نص ثابت.
  // لو البيلد لسه ناقص أو الاتنين متساويين، الجملة بتقول كده صراحةً.

  type Advice = {
    stronger: string[];
    weaker: string[];
    suitable: string;
    difficulty: string;
  };

  // خريطة السمة → طابع اللعب، مشتقة من الأرقام اللي البيلد كسب فيها.
  const STYLE_BY_ATTRIBUTE: { match: RegExp; text: string }[] = [
    { match: /صحة|دفاع|امتصاص|استعادة الصحة/, text: "قتال طويل ومقاومة" },
    { match: /هجوم جسدي|سرعة الهجوم|حرجة/, text: "ضرر متواصل بالضربات" },
    { match: /هجوم سحري/, text: "ضرر مهارات قوي" },
    { match: /تهدئة|مانا/, text: "مهارات أكتر في نفس الوقت" },
    { match: /سرعة الحركة/, text: "تنقّل ولحاق بالهدف" },
  ];

  const round = (value: number) =>
    Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);

  const adviceFor = (mine: typeof ta, theirs: typeof tb, cost: number, filled: number): Advice => {
    const deltas = statNames
      .map((name) => ({
        name,
        delta: (mine.map.get(name)?.value || 0) - (theirs.map.get(name)?.value || 0),
      }))
      .filter((entry) => Math.abs(entry.delta) > 0.001);

    const gains = deltas.filter((entry) => entry.delta > 0).sort((x, y) => y.delta - x.delta);
    const losses = deltas.filter((entry) => entry.delta < 0).sort((x, y) => x.delta - y.delta);

    const stronger = gains
      .slice(0, 2)
      .map((entry) => `${entry.name} +${round(entry.delta)}`);
    const weaker = losses
      .slice(0, 2)
      .map((entry) => `${entry.name} −${round(Math.abs(entry.delta))}`);

    const style = gains
      .map((entry) => STYLE_BY_ATTRIBUTE.find((rule) => rule.match.test(entry.name))?.text)
      .find((text) => !!text);

    let suitable: string;
    if (filled === 0) suitable = "لسه ما اخترتش معدات — ابدأ بالسلاح";
    else if (!stronger.length && !weaker.length) suitable = "نفس أرقام البيلد التاني بالظبط";
    else if (!stronger.length) suitable = "أضعف في كل السمات — عدّل الاختيارات";
    else if (style) suitable = style;
    else suitable = "متوازن — ينفع أكتر من دور";

    let difficulty: string;
    if (filled === 0) difficulty = "—";
    else if (cost < 2000) difficulty = "سهلة — رخيصة وسريعة التجميع";
    else if (cost < 4000) difficulty = "متوسطة — محتاجة وقت في التجميع";
    else difficulty = "صعبة — مكلفة ومحتاجة تجميع طويل";

    return { stronger, weaker, suitable, difficulty };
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

  const slots = (build: (Item | null)[], side: "a" | "b", title: string) => (
    <View style={{ flex: 1 }}>
      <Text
        style={{
          color: theme.primary,
          fontFamily: APP_FONT.bold,
          fontSize: 15,
          textAlign: "center",
          marginBottom: 8,
        }}
      >
        {title}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
        {build.map((item, i) => (
          // خانة فاضية = إجراء مش رسالة: «+» واضحة بتفتح بيكر المعدات.
          <TouchableOpacity
            key={i}
            onPress={() => setPick({ side, index: i })}
            accessibilityRole="button"
            accessibilityLabel={item ? "تغيير المعدة" : "إضافة معدة"}
            style={{
              width: 48,
              height: 48,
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
              <ImageWithFallback uri={item.image_url} style={{ width: 48, height: 48 }} />
            ) : (
              <Ionicons name="add" size={24} color={theme.primary} />
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 15, paddingBottom: 50 }}>
        <View style={{ flexDirection: "row-reverse", gap: 12 }}>
          {slots(a, "a", "البيلد الأول")}
          {slots(b, "b", "البيلد الثاني")}
        </View>
        <View
          style={{
            marginTop: 18,
            backgroundColor: theme.surface,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: theme.border,
            padding: 14,
          }}
        >
          <View
            style={{
              flexDirection: "row-reverse",
              justifyContent: "space-between",
              paddingVertical: 6,
            }}
          >
            <Text
              style={{
                color: ta.cost >= tb.cost ? theme.primary : theme.textSecondary,
                fontFamily: APP_FONT.bold,
              }}
            >
              {ta.cost}
            </Text>
            <Text style={{ color: theme.textPrimary, fontFamily: APP_FONT.semibold }}>
              التكلفة الكلية
            </Text>
            <Text
              style={{
                color: tb.cost >= ta.cost ? theme.primary : theme.textSecondary,
                fontFamily: APP_FONT.bold,
              }}
            >
              {tb.cost}
            </Text>
          </View>
          {statNames.map((name) => {
            const va = ta.map.get(name);
            const vb = tb.map.get(name);
            const fmt = (v?: { value: number; pct: boolean }) =>
              v ? `${v.value}${v.pct ? "%" : ""}` : "0";
            return (
              <View
                key={name}
                style={{
                  flexDirection: "row-reverse",
                  justifyContent: "space-between",
                  paddingVertical: 6,
                  borderTopWidth: 1,
                  borderTopColor: theme.border,
                }}
              >
                <Text
                  style={{
                    color: (va?.value || 0) >= (vb?.value || 0) ? theme.successBright : theme.textSecondary,
                    fontFamily: APP_FONT.bold,
                  }}
                >
                  {fmt(va)}
                </Text>
                <Text style={{ color: theme.textPrimary, fontFamily: APP_FONT.semibold }}>
                  {name}
                </Text>
                <Text
                  style={{
                    color: (vb?.value || 0) >= (va?.value || 0) ? theme.successBright : theme.textSecondary,
                    fontFamily: APP_FONT.bold,
                  }}
                >
                  {fmt(vb)}
                </Text>
              </View>
            );
          })}
          {statNames.length ? (
            <View style={{ flexDirection: "row-reverse", gap: 8, marginTop: 10 }}>
              {(
                [
                  { key: "A", advice: adviceA, filled: filledA },
                  { key: "B", advice: adviceB, filled: filledB },
                ] as const
              ).map(({ key, advice, filled }) => (
                <View
                  key={key}
                  style={{
                    flex: 1,
                    backgroundColor: theme.surfaceElevated,
                    borderWidth: 1,
                    borderColor: theme.goldHairline,
                    borderRadius: RADIUS.lg,
                    paddingHorizontal: 10,
                    paddingVertical: 9,
                    gap: 4,
                  }}
                >
                  <Text
                    style={{
                      color: theme.primary,
                      fontFamily: APP_FONT.bold,
                      fontSize: 12.5,
                      textAlign: "right",
                      writingDirection: "rtl",
                    }}
                  >
                    بيلد {key}
                  </Text>
                  {filled === 0 ? (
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
                      اختار معدات البيلد ده عشان يطلع لك رأي فيه.
                    </Text>
                  ) : (
                    <>
                      <AdviceLine
                        label="أقوى في"
                        value={advice.stronger.join(" ، ") || "مفيش فرق لصالحه"}
                        tone="good"
                        theme={theme}
                      />
                      <AdviceLine
                        label="هتتنازل عن"
                        value={advice.weaker.join(" ، ") || "مفيش تنازل"}
                        tone="bad"
                        theme={theme}
                      />
                      <AdviceLine
                        label="مناسب لـ"
                        value={advice.suitable}
                        tone="plain"
                        theme={theme}
                      />
                      <AdviceLine
                        label="الصعوبة"
                        value={advice.difficulty}
                        tone="plain"
                        theme={theme}
                      />
                    </>
                  )}
                </View>
              ))}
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
        </View>
      </ScrollView>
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
          <FlatList
            contentContainerStyle={{
              padding: 15,
              // البادينج من تحت مربوط بالـsafe area + ارتفاع شريط التنقل مش رقم ثابت،
              // فآخر صف معدات بيقف فوق الشريط على أي جهاز.
              paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 16,
            }}
            data={items}
            keyExtractor={(i) => String(i.id)}
            numColumns={4}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={{ flex: 1, alignItems: "center", margin: 6 }}
                onPress={() => {
                  if (!pick) return;
                  const setter = pick.side === "a" ? setA : setB;
                  setter((prev) => prev.map((x, i) => (i === pick.index ? item : x)));
                  setPick(null);
                }}
              >
                <ImageWithFallback
                  uri={item.image_url}
                  style={{ width: 56, height: 56, borderRadius: 14 }}
                />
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
        </View>
      </Modal>
    </ScreenContainer>
  );
}
