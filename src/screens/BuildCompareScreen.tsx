import React, { useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Modal, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../components/shared/ScreenContainer";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import { supabase } from "../lib/supabaseClient";
import { CACHE_KEYS, readCache, saveCache } from "../lib/offlineCache";
import { bundledEquipment } from "../assets/data";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { useTheme } from "../context/ThemeContext";
import { APP_FONT } from "../theme/typography";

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
  // السنابشوت المدمج: الشاشة مليانة من أول فتحة حتى من غير نت. الكاش
  // المحلي (الأحدث) بياخد الأولوية عليه، والسيرفر بياخد الأولوية على الاتنين.
  const [items, setItems] = useState<Item[]>(bundledEquipment as unknown as Item[]);
  const [a, setA] = useState<(Item | null)[]>(Array(6).fill(null));
  const [b, setB] = useState<(Item | null)[]>(Array(6).fill(null));
  const [pick, setPick] = useState<{ side: "a" | "b"; index: number } | null>(null);
  // قراءة الكاش لسه شغالة: من غير العلم ده الشاشة كانت بتطلع «مفيش نت» في أول
  // لحظة أوفلاين قبل ما الكاش يوصل، مع إن الداتا موجودة على الجهاز.
  const [cacheLoaded, setCacheLoaded] = useState(false);
  const isConnected = useNetworkStatus();

  useEffect(() => {
    // آخر قايمة معدات ناجحة بتتحفظ، عشان المقارنة تفتح من غير نت.
    void readCache<Item[]>(CACHE_KEYS.buildCompareItems)
      .then((cached) => {
        if (cached && cached.length) setItems((current) => (current.length ? current : cached));
      })
      .finally(() => setCacheLoaded(true));
    supabase
      .from("equipment")
      .select("id,name,image_url,cost,attributes")
      .then(({ data }) => {
        const rows = (data as Item[]) || [];
        // أوفلاين بيرجع [] — وماكنش مسموح يمسح اللي جاي من الكاش. كان
        // setItems([]) بيفضّي القايمة فالشاشة تقول «مفيش اتصال» والكاش مليان.
        if (rows.length) {
          setItems(rows);
          void saveCache(CACHE_KEYS.buildCompareItems, rows);
        }
      });
  }, []);

  const totals = (build: (Item | null)[]) => {
    const map = new Map<string, { value: number; pct: boolean }>();
    let cost = 0;
    build.forEach((item) => {
      if (!item) return;
      cost += item.cost || 0;
      (item.attributes || []).forEach((attr) => {
        const name = ar(attr.name);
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

  // من غير نت ومن غير كاش: شاشة «مفيش اتصال» بدل اختيار فاضي — بس بعد ما
  // نتأكد إن الكاش اتقرا فعلاً وفاضي، مش قبل كده.
  if (cacheLoaded && isConnected === false && items.length === 0) {
    return (
      <ScreenContainer>
        <NoInternetState onRetry={() => undefined} />
      </ScreenContainer>
    );
  }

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
          <TouchableOpacity
            key={i}
            onPress={() => setPick({ side, index: i })}
            accessibilityRole="button"
            accessibilityLabel="اختيار عنصر"
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.primary,
              backgroundColor: theme.surface,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {item ? (
              <ImageWithFallback uri={item.image_url} style={{ width: 48, height: 48 }} />
            ) : (
              <Ionicons name="add" size={20} color={theme.primary} />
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
                    color: (va?.value || 0) >= (vb?.value || 0) ? "#4ADE80" : theme.textSecondary,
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
                    color: (vb?.value || 0) >= (va?.value || 0) ? "#4ADE80" : theme.textSecondary,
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
        <View style={{ flex: 1, backgroundColor: theme.background, padding: 15 }}>
          <Text
            style={{
              color: theme.textPrimary,
              fontFamily: APP_FONT.bold,
              fontSize: 17,
              textAlign: "right",
              marginBottom: 12,
            }}
          >
            اختر معدة
          </Text>
          <FlatList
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
          <TouchableOpacity
            onPress={() => setPick(null)}
            style={{ padding: 14, alignItems: "center" }}
          >
            <Text style={{ color: theme.primary, fontFamily: APP_FONT.bold }}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </ScreenContainer>
  );
}
