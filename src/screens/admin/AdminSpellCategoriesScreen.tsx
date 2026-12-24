// src/screens/admin/AdminSpellCategoriesScreen.tsx
//
// «تصنيف التعويذات»: طارق بيحدد لكل تعويذة تصنيفها (هجوم / دفاع / تحكم / دعم)،
// وشاشة التعويذات بتتقسم مجموعات على الأساس ده. التصنيف عمود في جدول spells
// (spells.category) عشان يتغيّر من هنا من غير أي تحديث للتطبيق.
//
// الكتابة محكومة بصلاحية spells.edit على السيرفر (spells_write_perm).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";

import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";

const CATEGORIES: { key: string | null; label: string }[] = [
  { key: "attack", label: "هجوم" },
  { key: "defense", label: "دفاع" },
  { key: "control", label: "تحكم" },
  { key: "support", label: "دعم" },
  { key: null, label: "بدون" },
];

interface SpellRow {
  id: string;
  name: { ar?: string | null; en?: string | null } | null;
  image_url: string | null;
  category: string | null;
}

export default function AdminSpellCategoriesScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [rows, setRows] = useState<SpellRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("spells")
      .select("id,name,image_url,category")
      .order("created_at", { ascending: true });
    if (loadError) {
      setError(loadError.message);
      setRows([]);
      return;
    }
    setError(null);
    setRows((data ?? []) as SpellRow[]);
  }, []);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const saveCategory = async (row: SpellRow, category: string | null) => {
    if (busyId) return;
    const previous = row.category;
    if ((previous ?? null) === category) return;
    setBusyId(row.id);
    setRows((current) =>
      current.map((item) => (item.id === row.id ? { ...item, category } : item)),
    );
    const { error: saveError } = await supabase
      .from("spells")
      .update({ category })
      .eq("id", row.id);
    setBusyId(null);
    if (saveError) {
      setRows((current) =>
        current.map((item) => (item.id === row.id ? { ...item, category: previous } : item)),
      );
      Toast.show({ type: "error", text1: "ماحفظش التصنيف", text2: saveError.message });
      return;
    }
    Toast.show({ type: "success", text1: "اتحفظ التصنيف" });
  };

  return (
    <View style={styles.screen}>
      <CustomHeader title="تصنيف التعويذات" canGoBack />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={theme.primary}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.intro}>
            اختار تصنيف كل تعويذة — شاشة التعويذات بتتقسم مجموعات على الأساس ده، والتغيير بيظهر
            من غير تحديث للتطبيق.
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {rows.map((row) => (
            <View key={row.id} style={styles.card}>
              <View style={styles.head}>
                <Text style={styles.name} numberOfLines={1}>
                  {row.name?.ar || row.name?.en || "تعويذة"}
                </Text>
                <ImageWithFallback uri={row.image_url} style={styles.image} />
              </View>
              <View style={styles.chips}>
                {CATEGORIES.map((category) => {
                  const active = (row.category ?? null) === category.key;
                  return (
                    <TouchableOpacity
                      key={category.label}
                      style={[styles.chip, active && styles.chipActive]}
                      activeOpacity={0.85}
                      disabled={busyId === row.id}
                      onPress={() => void saveCategory(row, category.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`${row.name?.ar ?? "تعويذة"} — ${category.label}`}
                    >
                      {active ? (
                        <Ionicons
                          name="checkmark"
                          size={13}
                          color={theme.onSelectedFill}
                        />
                      ) : null}
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {category.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {busyId === row.id ? (
                  <ActivityIndicator size="small" color={theme.primary} />
                ) : null}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    content: { padding: SPACING.md, gap: 10, paddingBottom: 40 },
    intro: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 19,
    },
    error: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      padding: 12,
      gap: 10,
    },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
    name: {
      flex: 1,
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    image: {
      width: 34,
      height: 34,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.focus,
      borderColor: theme.primary,
    },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", alignItems: "center", gap: 6 },
    chip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    chipActive: { backgroundColor: theme.selectedFill, borderColor: theme.selectedFill },
    chipText: { fontFamily: APP_FONT.medium, fontSize: 11.5, color: theme.sectionSubtitle },
    chipTextActive: { color: theme.onSelectedFill, fontFamily: APP_FONT.semibold },
  });
