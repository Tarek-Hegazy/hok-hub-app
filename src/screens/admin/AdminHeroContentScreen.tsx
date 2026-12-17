// src/screens/admin/AdminHeroContentScreen.tsx
//
// «تعديل محتوى الأبطال»: الأدمن والمشرف يعدّلوا نصوص البطل ولينك فيديو الشرح
// من غير ما يلمسوا الداتا بإيدهم. الدخول نفسه محكوم بمفتاح heroes.edit
// (والزرار في اللوحة محكوم بـ ui.edit_heroes)، فلو المفتاح مقفول الشاشة
// بتقول كده بدل ما تسمح بالحفظ.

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
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import useHasPermission from "../../hooks/useHasPermission";
import { localizedText } from "../../components/heroes/heroData";

interface HeroRow {
  id: string;
  name: any;
  hero_title: any;
  description: any;
  playstyleGuide: any;
  guideVideos: any;
  image_url: string | null;
}

const textOf = (value: any): string => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return typeof value.ar === "string" ? value.ar : "";
};
const textEnOf = (value: any): string => {
  if (!value || typeof value !== "object") return "";
  return typeof value.en === "string" ? value.en : "";
};

export default function AdminHeroContentScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const canEdit = useHasPermission("heroes.edit");

  const [heroes, setHeroes] = useState<HeroRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<HeroRow | null>(null);
  const [form, setForm] = useState({
    nameAr: "",
    nameEn: "",
    titleAr: "",
    descriptionAr: "",
    descriptionEn: "",
    playstyleAr: "",
    videoId: "",
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("heroes")
      .select("id,name,hero_title,description,playstyleGuide,guideVideos,image_url")
      .order("name", { ascending: true });
    if (error) {
      Toast.show({ type: "error", text1: "مقدرتش أقرأ الأبطال", text2: error.message.slice(0, 80) });
      setHeroes([]);
    } else {
      setHeroes((data ?? []) as HeroRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pick = (hero: HeroRow) => {
    const video = Array.isArray(hero.guideVideos) ? hero.guideVideos[0] : null;
    setSelected(hero);
    setForm({
      nameAr: textOf(hero.name),
      nameEn: textEnOf(hero.name),
      titleAr: textOf(hero.hero_title),
      descriptionAr: textOf(hero.description),
      descriptionEn: textEnOf(hero.description),
      playstyleAr: textOf(hero.playstyleGuide),
      videoId: (video?.youtubeId ?? video?.videoId ?? "") as string,
    });
  };

  const save = async () => {
    if (!selected) return;
    if (!form.nameAr.trim()) {
      Toast.show({ type: "error", text1: "الاسم العربي مطلوب" });
      return;
    }
    setSaving(true);
    const merge = (old: any, ar: string, en: string) => {
      const base = old && typeof old === "object" ? old : {};
      return { ...base, ar: ar.trim(), en: en.trim() };
    };
    const existingVideos = Array.isArray(selected.guideVideos) ? selected.guideVideos : [];
    const guideVideos = form.videoId.trim()
      ? [
          { ...(existingVideos[0] ?? {}), youtubeId: form.videoId.trim() },
          ...existingVideos.slice(1),
        ]
      : existingVideos;

    const { error } = await supabase
      .from("heroes")
      .update({
        name: merge(selected.name, form.nameAr, form.nameEn),
        hero_title: merge(selected.hero_title, form.titleAr, textEnOf(selected.hero_title)),
        description: merge(selected.description, form.descriptionAr, form.descriptionEn),
        playstyleGuide: merge(selected.playstyleGuide, form.playstyleAr, textEnOf(selected.playstyleGuide)),
        guideVideos,
        updated_at: new Date().toISOString(),
      })
      .eq("id", selected.id);
    setSaving(false);
    if (error) {
      Toast.show({ type: "error", text1: "مش اتحفظ", text2: error.message.slice(0, 90) });
      return;
    }
    Toast.show({ type: "success", text1: "اتحفظ", text2: "هيظهر في التطبيق بعد إعادة التحميل." });
    setSelected(null);
    await load();
  };

  const filtered = useMemo(() => {
    const needle = search.trim();
    if (!needle) return heroes;
    return heroes.filter((hero) => localizedText(hero.name, "").includes(needle));
  }, [heroes, search]);

  if (!canEdit) {
    return (
      <View style={styles.container}>
        <CustomHeader title="تعديل محتوى الأبطال" subtitle="محتاج صلاحية" canGoBack />
        <View style={styles.lockedBox}>
          <Ionicons name="lock-closed-outline" size={22} color={theme.textMuted} />
          <Text style={styles.lockedText}>
            نوع حسابك مش عنده صلاحية heroes.edit. الإدارة تقدر تفتحها من «تعديل الصلاحيات».
          </Text>
        </View>
      </View>
    );
  }

  if (selected) {
    return (
      <View style={styles.container}>
        <CustomHeader title={textOf(selected.name) || "تعديل بطل"} subtitle="محتوى البطل" canGoBack />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.heroHead}>
            <ImageWithFallback uri={selected.image_url} style={styles.avatar} contentFit="cover" />
            <Text style={styles.heroName}>{textOf(selected.name)}</Text>
          </View>

          <Text style={styles.label}>الاسم بالعربي</Text>
          <TextInput value={form.nameAr} onChangeText={(v) => setForm({ ...form, nameAr: v })} style={styles.input} maxLength={60} />

          <Text style={styles.label}>الاسم بالإنجليزي</Text>
          <TextInput value={form.nameEn} onChangeText={(v) => setForm({ ...form, nameEn: v })} style={[styles.input, styles.ltrInput]} maxLength={60} />

          <Text style={styles.label}>اللقب</Text>
          <TextInput value={form.titleAr} onChangeText={(v) => setForm({ ...form, titleAr: v })} style={styles.input} maxLength={80} />

          <Text style={styles.label}>الوصف (عربي)</Text>
          <TextInput
            value={form.descriptionAr}
            onChangeText={(v) => setForm({ ...form, descriptionAr: v })}
            style={[styles.input, styles.multiline]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />

          <Text style={styles.label}>الوصف (إنجليزي)</Text>
          <TextInput
            value={form.descriptionEn}
            onChangeText={(v) => setForm({ ...form, descriptionEn: v })}
            style={[styles.input, styles.multiline, styles.ltrInput]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />

          <Text style={styles.label}>أسلوب اللعب (عربي)</Text>
          <TextInput
            value={form.playstyleAr}
            onChangeText={(v) => setForm({ ...form, playstyleAr: v })}
            style={[styles.input, styles.multiline]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />

          <Text style={styles.label}>لينك فيديو الشرح (YouTube ID)</Text>
          <TextInput
            value={form.videoId}
            onChangeText={(v) => setForm({ ...form, videoId: v })}
            style={[styles.input, styles.ltrInput]}
            placeholder="dQw4w9WgXcQ"
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            maxLength={20}
          />

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.disabledButton]}
            onPress={() => void save()}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving ? <ActivityIndicator color={theme.onPrimaryFill} /> : <Text style={styles.primaryText}>حفظ</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.ghostButton} onPress={() => setSelected(null)} accessibilityRole="button">
            <Text style={styles.ghostText}>رجوع للقائمة</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CustomHeader title="تعديل محتوى الأبطال" subtitle="نصوص البطل وفيديو الشرح" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchBox}>
          <Ionicons name="search" size={14} color={theme.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث باسم البطل..."
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
          />
        </View>
        {loading ? (
          <View style={styles.center}><ActivityIndicator color={theme.primary} /></View>
        ) : (
          filtered.map((hero) => (
            <TouchableOpacity key={hero.id} style={styles.row} onPress={() => pick(hero)} accessibilityRole="button">
              <ImageWithFallback uri={hero.image_url} style={styles.rowAvatar} contentFit="cover" />
              <Text style={styles.rowName} numberOfLines={1}>{localizedText(hero.name, "")}</Text>
              <Ionicons name="chevron-back" size={15} color={theme.textMuted} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.sm },
    lockedBox: { padding: SPACING.xl, alignItems: "center", gap: SPACING.sm },
    lockedText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    heroHead: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm, marginBottom: SPACING.xs },
    avatar: { width: 44, height: 44, borderRadius: RADIUS.sm, backgroundColor: theme.surfaceElevated },
    heroName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    label: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    input: {
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.inputBackground,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      textAlign: "right",
      writingDirection: "rtl",
    },
    ltrInput: { writingDirection: "ltr", textAlign: "left" },
    multiline: { minHeight: 96 },
    primaryButton: {
      minHeight: MIN_TOUCH_TARGET + 4,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      marginTop: SPACING.sm,
    },
    primaryText: { fontFamily: APP_FONT.bold, fontSize: TYPE.body, color: theme.onPrimaryFill, writingDirection: "rtl" },
    disabledButton: { opacity: 0.6 },
    ghostButton: {
      minHeight: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    ghostText: { fontFamily: APP_FONT.semibold, fontSize: TYPE.label, color: theme.textPrimary, writingDirection: "rtl" },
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
    center: { paddingVertical: SPACING.xl, alignItems: "center" },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 52,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    rowAvatar: { width: 34, height: 34, borderRadius: RADIUS.sm, backgroundColor: theme.surfaceElevated },
    rowName: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
