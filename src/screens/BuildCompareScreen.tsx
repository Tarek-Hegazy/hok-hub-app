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
import { APP_FONT } from "../theme/typography";
import { BORDER, RADIUS } from "../theme/layout";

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

export default function BuildCompareScreen() {
  const { theme } = useTheme();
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
    const map = new Map<string, { value: number; pct: boolean; per5s: boolean }>();
    let cost = 0;
    build.forEach((item) => {
      if (!item) return;
      cost += item.cost || 0;
      (item.attributes || []).forEach((attr) => {
        const name = ar(attr.name);
        const raw = String(attr.value || "");
        // «+100/5s» كانت بتتحول 1005 لأننا كنا بنشيل كل حاجة غير الأرقام.
        // بناخد أول رقم بس، وبنعلّم إن القيمة لكل 5 ثواني عشان تتعرض «/5s».
        const match = raw.match(/-?\d+(?:\.\d+)?/);
        const num = match ? parseFloat(match[0]) : 0;
        const pct = raw.includes("%");
        const per5s = /\/\s*5\s*s/i.test(raw);
        const cur = map.get(name) || { value: 0, pct, per5s };
        cur.value += num;
        cur.pct = cur.pct || pct;
        cur.per5s = cur.per5s || per5s;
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
            const fmt = (v?: { value: number; pct: boolean; per5s: boolean }) =>
              v ? `${v.value}${v.pct ? "%" : ""}${v.per5s ? "/5s" : ""}` : "0";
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
                    color: (va?.value || 0) >= (vb?.value || 0) ? theme.success : theme.textSecondary,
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
                    color: (vb?.value || 0) >= (va?.value || 0) ? theme.success : theme.textSecondary,
                    fontFamily: APP_FONT.bold,
                  }}
                >
                  {fmt(vb)}
                </Text>
              </View>
            );
          })}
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
            contentContainerStyle={{ padding: 15, paddingBottom: 24 }}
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
