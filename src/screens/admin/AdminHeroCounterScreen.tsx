// src/screens/admin/AdminHeroCounterScreen.tsx
//
// «كونتر الأبطال»: طارق بيكتب نصايح اللعب ضد البطل، ويحدد بنفسه مين يغلبه.
// كل ده في جدول hero_counter_guides — بيتغيّر من هنا من غير أي تحديث للتطبيق.
//
// القاعدة: counter_hero_ids فاضي (null) = شاشة كونتر الهيرو بتكمل على محرّك
// المواجهات زي ما هو. أول ما يتكتب فيه أبطال، قايمته هي اللي تظهر.
// الكتابة محكومة بصلاحية ui.edit_heroes على السيرفر.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE, TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { localizedText } from "../../components/heroes/heroData";

interface HeroRow {
  id: string;
  name: { ar?: string | null; en?: string | null } | null;
  image_url: string | null;
}

interface GuideRow {
  hero_id: string;
  tips: string | null;
  counter_hero_ids: string[] | null;
  is_visible: boolean;
  admin_edited_at?: string | null;
}

const heroName = (hero: HeroRow | undefined): string =>
  hero ? localizedText(hero.name, "بطل") : "بطل";

export default function AdminHeroCounterScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [heroes, setHeroes] = useState<HeroRow[]>([]);
  const [guides, setGuides] = useState<Record<string, GuideRow>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [openHero, setOpenHero] = useState<string | null>(null);
  const [draftTips, setDraftTips] = useState("");
  const [draftCounters, setDraftCounters] = useState<string[]>([]);
  const [draftVisible, setDraftVisible] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    const [heroesResult, guidesResult] = await Promise.all([
      supabase.from("heroes").select("id,name,image_url").order("id", { ascending: true }),
      supabase.from("hero_counter_guides").select("hero_id,tips,counter_hero_ids,is_visible"),
    ]);
    if (heroesResult.error || guidesResult.error) {
      setError(heroesResult.error?.message ?? guidesResult.error?.message ?? "خطأ قراءة");
      return;
    }
    setError(null);
    setHeroes((heroesResult.data ?? []) as HeroRow[]);
    const map: Record<string, GuideRow> = {};
    ((guidesResult.data ?? []) as GuideRow[]).forEach((row) => {
      map[row.hero_id] = row;
    });
    setGuides(map);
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

  const byId = useMemo(
    () => new Map(heroes.map((hero) => [String(hero.id), hero] as const)),
    [heroes],
  );

  const openEditor = (heroId: string) => {
    const row = guides[heroId];
    setOpenHero(heroId);
    setDraftTips(row?.tips ?? "");
    setDraftCounters(row?.counter_hero_ids ?? []);
    setDraftVisible(row?.is_visible ?? true);
  };

  const save = async () => {
    if (!openHero || saving) return;
    setSaving(openHero);
    const now = new Date().toISOString();
    const payload = {
      hero_id: openHero,
      tips: draftTips.trim() ? draftTips.trim() : null,
      counter_hero_ids: draftCounters.length > 0 ? draftCounters : null,
      is_visible: draftVisible,
      updated_at: now,
      // ختم إن ده تعديل طارق بنفسه: من اللحظة دي علاقاته بتغلب كل المصادر
      // المسحوبة في دمج المواجهات. من غير الختم الصف بيتعامل كبذرة قديمة.
      admin_edited_at: now,
    };
    const { error: saveError } = await supabase
      .from("hero_counter_guides")
      .upsert(payload, { onConflict: "hero_id" });
    setSaving(null);
    if (saveError) {
      Toast.show({ type: "error", text1: "ماحفظش", text2: saveError.message });
      return;
    }
    setGuides((current) => ({ ...current, [openHero]: payload as GuideRow }));
    setOpenHero(null);
    Toast.show({ type: "success", text1: "تم الحفظ" });
  };

  const pickerList = useMemo(() => {
    const term = search.trim();
    return heroes
      .filter((hero) => hero.id !== openHero)
      .filter((hero) => !draftCounters.includes(String(hero.id)))
      .filter((hero) => (term ? heroName(hero).includes(term) : true));
  }, [heroes, search, draftCounters, openHero]);

  if (openHero) {
    return (
      <View style={styles.screen}>
        <CustomHeader title={`كونتر ${heroName(byId.get(openHero))}`} canGoBack />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>نصايح اللعب ضده</Text>
          <TextInput
            value={draftTips}
            onChangeText={setDraftTips}
            placeholder="اكتب النصايح اللي بتتقال للاعب قبل ما يواجه البطل ده"
            placeholderTextColor={theme.placeholder}
            multiline
            style={styles.textarea}
            textAlignVertical="top"
          />

          <Text style={styles.label}>مين يغلبه</Text>
          <Text style={styles.hint}>اتركها فارغة وستكمل الشاشة على محرك المواجهات كما هو.</Text>
          <View style={styles.counterList}>
            {draftCounters.length === 0 ? (
              <Text style={styles.hint}>لم يتم اختيار أبطال.</Text>
            ) : (
              draftCounters.map((id) => (
                <View key={id} style={styles.counterRow}>
                  <ImageWithFallback uri={byId.get(id)?.image_url} style={styles.counterArt} />
                  <Text style={styles.counterName} numberOfLines={1}>
                    {heroName(byId.get(id))}
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`شيل ${heroName(byId.get(id))}`}
                    style={styles.removeButton}
                    onPress={() =>
                      setDraftCounters((current) => current.filter((item) => item !== id))
                    }
                  >
                    <Ionicons name="close" size={16} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>
              ))
            )}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="أضف بطل"
              style={styles.addButton}
              onPress={() => {
                setSearch("");
                setPickerOpen(true);
              }}
            >
              <Ionicons name="add" size={17} color={theme.primary} />
              <Text style={styles.addLabel}>أضف بطل</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            accessibilityRole="switch"
            accessibilityState={{ checked: draftVisible }}
            accessibilityLabel="ظاهر في التطبيق"
            style={styles.switchRow}
            onPress={() => setDraftVisible((current) => !current)}
          >
            <View style={[styles.checkbox, draftVisible && styles.checkboxOn]}>
              {draftVisible ? (
                <Ionicons name="checkmark" size={13} color={theme.onSelectedFill} />
              ) : null}
            </View>
            <Text style={styles.switchLabel}>ظاهر في التطبيق</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="حفظ"
            style={styles.saveButton}
            disabled={saving !== null}
            onPress={() => void save()}
          >
            {saving ? (
              <ActivityIndicator color={theme.onPrimaryFill} />
            ) : (
              <Text style={styles.saveLabel}>حفظ</Text>
            )}
          </TouchableOpacity>
        </ScrollView>

        <Modal
          visible={pickerOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setPickerOpen(false)}
        >
          <View style={styles.overlay}>
            <View style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.md }]}>
              <View style={styles.sheetHead}>
                <Text style={styles.sheetTitle}>أضف بطل</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="إغلاق"
                  onPress={() => setPickerOpen(false)}
                >
                  <Ionicons name="close" size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="دوّر على بطل"
                placeholderTextColor={theme.placeholder}
                style={styles.search}
              />
              <ScrollView style={styles.sheetList}>
                {pickerList.slice(0, 60).map((hero) => (
                  <TouchableOpacity
                    key={hero.id}
                    accessibilityRole="button"
                    accessibilityLabel={heroName(hero)}
                    style={styles.pickRow}
                    onPress={() => {
                      setDraftCounters((current) => [...current, String(hero.id)]);
                      setPickerOpen(false);
                    }}
                  >
                    <ImageWithFallback uri={hero.image_url} style={styles.counterArt} />
                    <Text style={styles.counterName} numberOfLines={1}>
                      {heroName(hero)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <CustomHeader title="كونتر الأبطال" canGoBack />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} />
          }
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.intro}>
            لكل بطل: نصايح اللعب ضده، ومين يغلبه. القايمة الفاضية معناها إن الشاشة بتكمل على محرّك
            المواجهات.
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {heroes.map((hero) => {
            const row = guides[hero.id];
            const counters = row?.counter_hero_ids ?? [];
            return (
              <TouchableOpacity
                key={hero.id}
                accessibilityRole="button"
                accessibilityLabel={heroName(hero)}
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => openEditor(hero.id)}
              >
                <ImageWithFallback uri={hero.image_url} style={styles.art} />
                <View style={styles.cardText}>
                  <Text style={styles.name} numberOfLines={1}>
                    {heroName(hero)}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {row?.tips
                      ? `نصايح مكتوبة · ${counters.length > 0 ? `${counters.length} بطل مسجّل` : "المحرّك هو اللي بيحدد"}`
                      : "لا توجد نصائح بعد — المحرك هو الذي يحدد"}
                  </Text>
                </View>
                <Ionicons name="chevron-back" size={15} color={theme.textMuted} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    content: { padding: SPACING.md, gap: 10, paddingBottom: 40, paddingTop: SCREEN_TOP_GAP },
    intro: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 19,
    },
    hint: {
      ...TYPOGRAPHY.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 18,
    },
    error: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm + 2,
      padding: SPACING.sm + 2,
      minHeight: 64,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    cardText: { flex: 1, alignItems: "flex-end" },
    art: { width: 44, height: 44, borderRadius: RADIUS.sm },
    name: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    meta: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    label: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.sm,
    },
    textarea: {
      minHeight: 140,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.inputBorder,
      backgroundColor: theme.inputBackground,
      padding: SPACING.md,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      textAlign: "right",
      writingDirection: "rtl",
    },
    counterList: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      padding: SPACING.sm,
      gap: 6,
    },
    counterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 44,
    },
    counterArt: { width: 34, height: 34, borderRadius: RADIUS.sm },
    counterName: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    removeButton: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
    addButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
    },
    addLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.primary,
      writingDirection: "rtl",
    },
    switchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 44,
      marginTop: SPACING.xs,
    },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 6,
      borderWidth: BORDER.control,
      borderColor: theme.border,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxOn: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    switchLabel: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    saveButton: {
      minHeight: 48,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primaryFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: SPACING.sm,
    },
    saveLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    overlay: { flex: 1, backgroundColor: theme.backdrop, justifyContent: "flex-end" },
    sheet: {
      maxHeight: "82%",
      backgroundColor: theme.navbar,
      borderTopLeftRadius: RADIUS.xl,
      borderTopRightRadius: RADIUS.xl,
      borderTopWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      paddingTop: SPACING.md,
    },
    sheetHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: SPACING.md,
    },
    sheetTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    search: {
      margin: SPACING.md,
      minHeight: 42,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.inputBorder,
      backgroundColor: theme.inputBackground,
      paddingHorizontal: SPACING.md,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sheetList: { flexGrow: 0 },
    pickRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      minHeight: 52,
    },
  });
