// src/screens/admin/AdminTierListScreen.tsx
//
// «تعديل التير ليست» في لوحة الأدمن (بند «تعديل التير ليست» في خطة طارق).
// كل تعديل هنا يدوي، فبيثبّت الصف في وجه السكربت: tier_locked = true مع وقت
// التعديل، والسكربت بيتخطى أي صف مقفول. زرار «إرجاع للسكربت» بيرجّع الصف
// للتحكم الآلي (tier_locked = false).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import type { LocalizedText } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { getTierTextColor } from "../../theme/tierColors";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { getTierColor } from "../../theme/tierColors";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { localizedText } from "../../components/heroes/heroData";

const TIERS = ["S", "A", "B", "C", "D"];

interface HeroRow {
  id: string;
  name: LocalizedText;
  image_url: string | null;
  tier: string | null;
  tier_locked: boolean | null;
  tier_locked_at: string | null;
}

export default function AdminTierListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [heroes, setHeroes] = useState<HeroRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const withLock = await supabase
      .from("heroes")
      .select("id,name,image_url,tier,tier_locked,tier_locked_at")
      .order("name", { ascending: true });
    if (!withLock.error) {
      setHeroes((withLock.data ?? []) as HeroRow[]);
      setLoading(false);
      return;
    }
    // الأعمدة الجديدة ممكن تكون لسه ما اتضافتش: بنعرض الشاشة من غير حالة القفل
    // بدل ما نقع بالكامل.
    const fallback = await supabase
      .from("heroes")
      .select("id,name,image_url,tier")
      .order("name", { ascending: true });
    if (fallback.error) {
      setError("مقدرتش أقرأ الأبطال. جرّب تحديث الصفحة.");
      setHeroes([]);
    } else {
      setHeroes(
        ((fallback.data ?? []) as HeroRow[]).map((row) => ({
          ...row,
          tier_locked: null,
          tier_locked_at: null,
        })),
      );
      setError("عمود القفل غير موجود بعد على heroes — سيُحفظ التعديل دون تثبيت ضد السكربت.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = search.trim();
    if (!needle) return heroes;
    return heroes.filter((hero) => localizedText(hero.name, "").includes(needle));
  }, [heroes, search]);

  const lockedCount = heroes.filter((hero) => hero.tier_locked === true).length;

  const setTier = async (hero: HeroRow, tier: string) => {
    if (savingId) return;
    const nextTier = (hero.tier ?? "").toUpperCase() === tier ? null : tier;
    const previous = hero;
    setSavingId(hero.id);
    setHeroes((current) =>
      current.map((row) =>
        row.id === hero.id
          ? { ...row, tier: nextTier, tier_locked: true, tier_locked_at: new Date().toISOString() }
          : row,
      ),
    );
    const { error: updateError } = await supabase
      .from("heroes")
      .update({
        tier: nextTier,
        tier_locked: true,
        tier_locked_at: new Date().toISOString(),
        // الإصدار بيقارن بـupdated_at: من غيره التعديل مايتحسّش على الأجهزة
        // التانية وبتفضل شايفة التير القديم.
        updated_at: new Date().toISOString(),
      })
      .eq("id", hero.id);
    if (updateError) {
      setHeroes((current) => current.map((row) => (row.id === hero.id ? previous : row)));
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: updateError.message.slice(0, 90) });
    }
    setSavingId(null);
  };

  const releaseToScript = async (hero: HeroRow) => {
    if (savingId) return;
    setSavingId(hero.id);
    const previous = hero;
    setHeroes((current) =>
      current.map((row) =>
        row.id === hero.id ? { ...row, tier_locked: false, tier_locked_at: null } : row,
      ),
    );
    const { error: updateError } = await supabase
      .from("heroes")
      .update({
        tier_locked: false,
        tier_locked_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", hero.id);
    if (updateError) {
      setHeroes((current) => current.map((row) => (row.id === hero.id ? previous : row)));
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: updateError.message.slice(0, 90) });
    }
    setSavingId(null);
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="تعديل التير ليست" subtitle="التعديل اليدوي يثبّت الصف" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.noteBanner}>
          <Ionicons name="lock-closed-outline" size={15} color={theme.primary} />
          <Text style={styles.noteText}>
            أي بطل تغيّر تيره هنا بيتقفل يدوي والسكربت بيتخطاه. «إرجاع للسكربت» بيرجّعه للتحكم الآلي.
          </Text>
        </View>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>{heroes.length} بطل</Text>
          <Text style={styles.summaryText}>مقفول يدوي: {lockedCount}</Text>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={15} color={theme.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث باسم البطل..."
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
          />
        </View>

        {!!error && <Text style={styles.warnText}>{error}</Text>}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : filtered.length === 0 ? (
          <Text style={styles.warnText}>لا يوجد أبطال مطابقون.</Text>
        ) : (
          filtered.map((hero) => (
            <View key={hero.id} style={styles.row}>
              <ImageWithFallback uri={hero.image_url} style={styles.avatar} contentFit="cover" />
              <View style={styles.info}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {localizedText(hero.name, "")}
                  </Text>
                  {hero.tier_locked === true ? (
                    <View style={styles.lockChip}>
                      <Ionicons name="lock-closed" size={10} color={theme.primary} />
                      <Text style={styles.lockText}>مقفول</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.tierRow}>
                  {TIERS.map((tier) => {
                    const active = (hero.tier ?? "").toUpperCase() === tier;
                    return (
                      <TouchableOpacity
                        key={tier}
                        onPress={() => void setTier(hero, tier)}
                        disabled={savingId === hero.id}
                        style={[
                          styles.tierChip,
                          active && {
                            backgroundColor: getTierColor(tier, theme),
                            borderColor: getTierColor(tier, theme),
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`تير ${tier}`}
                      >
                        <Text
                          style={[
                            styles.tierChipText,
                            active && { color: getTierTextColor(tier, theme) },
                          ]}
                        >
                          {tier}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  {savingId === hero.id ? (
                    <ActivityIndicator size="small" color={theme.primary} />
                  ) : null}
                </View>
              </View>
              {hero.tier_locked === true ? (
                <TouchableOpacity
                  onPress={() => void releaseToScript(hero)}
                  disabled={savingId === hero.id}
                  style={styles.releaseButton}
                  accessibilityRole="button"
                >
                  <Ionicons name="refresh-outline" size={13} color={theme.primary} />
                  <Text style={styles.releaseText}>إرجاع للسكربت</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.sm, paddingTop: SCREEN_TOP_GAP },
    noteBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.sm,
    },
    noteText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    summaryRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      paddingHorizontal: 2,
    },
    summaryText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    searchBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.inputBackground,
      paddingHorizontal: SPACING.md,
    },
    searchInput: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingVertical: 6,
    },
    warnText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.warning,
      textAlign: "right",
      writingDirection: "rtl",
      paddingHorizontal: 2,
    },
    center: { paddingVertical: SPACING.xl, alignItems: "center" },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      paddingVertical: SPACING.sm + 2,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.sm,
      backgroundColor: theme.surfaceElevated,
    },
    info: { flex: 1, gap: 5 },
    nameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    name: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      flexShrink: 1,
    },
    lockChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      borderRadius: RADIUS.xs,
      paddingHorizontal: 4,
      paddingVertical: 1,
    },
    lockText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    tierRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5 },
    tierChip: {
      minWidth: 34,
      minHeight: MIN_TOUCH_TARGET - 2,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.xs,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    tierChipText: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, color: theme.textSecondary },
    tierChipTextActive: { color: theme.onSelectedFill },
    releaseButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      minHeight: MIN_TOUCH_TARGET - 8,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    releaseText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
  });
