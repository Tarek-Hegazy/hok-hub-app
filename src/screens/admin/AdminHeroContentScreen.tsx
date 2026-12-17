// src/screens/admin/AdminHeroContentScreen.tsx
//
// «تعديل محتوى الأبطال»: الأدمن والمشرف يعدّلوا نصوص البطل ولينك فيديو الشرح
// من غير ما يلمسوا الداتا بإيدهم. الدخول نفسه محكوم بمفتاح heroes.edit
// (والزرار في اللوحة محكوم بـ ui.edit_heroes)، فلو المفتاح مقفول الشاشة
// بتقول كده بدل ما تسمح بالحفظ.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useRoute } from "@react-navigation/native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import useHasPermission from "../../hooks/useHasPermission";
import { localizedText, parseSkillDescription, stripColorTags } from "../../components/heroes/heroData";

interface HeroRow {
  id: string;
  name: any;
  hero_title: any;
  description: any;
  playstyleGuide: any;
  guideVideos: any;
  skills: any;
  image_url: string | null;
}

interface SkillDraft {
  nameAr: string;
  descAr: string;
}

interface VideoDraft {
  youtubeId: string;
  title: string;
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

// الوصف وأسلوب اللعب مخزّنين فيهم تاجات ألوان (color=#...). بنعرضهم من غير
// تاجات في الحقول عشان الأدمن يقرأ الكلام، وبنرجّع النص الأصلي زي ما هو لو
// الحقل ماتلمسش — فالألوان ماتضيعش من غير ما حد يقصد.
const resolveText = (raw: string, current: string): string => {
  if (!raw) return current.trim();
  return stripColorTags(raw) === current ? raw : current.trim();
};

const hasColorTag = (value: string): boolean => /<color\s*=/i.test(value);

function ColorPreview({ text, style }: { text: string; style?: any }) {
  const segments = parseSkillDescription(text);
  return (
    <Text style={style}>
      {segments.map((segment, index) => (
        <Text key={index} style={segment.color ? { color: segment.color } : undefined}>
          {segment.text}
        </Text>
      ))}
    </Text>
  );
}

export default function AdminHeroContentScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const canEdit = useHasPermission("heroes.edit");
  const route = useRoute<any>();
  const requestedHeroId: string | undefined = route?.params?.heroId ? String(route.params.heroId) : undefined;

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
  });
  const [skills, setSkills] = useState<SkillDraft[]>([]);
  const [videos, setVideos] = useState<VideoDraft[]>([]);
  const [rawText, setRawText] = useState({ descriptionAr: "", descriptionEn: "", playstyleAr: "" });
  const [rawSkillDesc, setRawSkillDesc] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("heroes")
      .select("id,name,hero_title,description,playstyleGuide,guideVideos,skills,image_url")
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

  // لو الشاشة اتفتحت من صفحة بطل، بنفتح محرره على طول بدل ما نرجع للقايمة.
  const preselected = useRef(false);
  useEffect(() => {
    if (preselected.current || !requestedHeroId || !heroes.length) return;
    const match = heroes.find((hero) => String(hero.id) === requestedHeroId);
    if (match) {
      preselected.current = true;
      pick(match);
    }
  }, [heroes, requestedHeroId]);

  const pick = (hero: HeroRow) => {
    setSelected(hero);
    const raw = {
      descriptionAr: textOf(hero.description),
      descriptionEn: textEnOf(hero.description),
      playstyleAr: textOf(hero.playstyleGuide),
    };
    setRawText(raw);
    setForm({
      nameAr: textOf(hero.name),
      nameEn: textEnOf(hero.name),
      titleAr: textOf(hero.hero_title),
      descriptionAr: stripColorTags(raw.descriptionAr),
      descriptionEn: stripColorTags(raw.descriptionEn),
      playstyleAr: stripColorTags(raw.playstyleAr),
    });
    const rawSkills = Array.isArray(hero.skills) ? hero.skills : [];
    setRawSkillDesc(rawSkills.map((skill: any) => textOf(skill?.description ?? skill?.skillDesc)));
    setSkills(
      rawSkills.map((skill: any) => ({
        nameAr: textOf(skill?.name ?? skill?.skillName),
        descAr: stripColorTags(textOf(skill?.description ?? skill?.skillDesc)),
      })),
    );
    const rawVideos = Array.isArray(hero.guideVideos) ? hero.guideVideos : [];
    setVideos(
      rawVideos.map((video: any) => ({
        youtubeId: (video?.youtubeId ?? video?.videoId ?? "") as string,
        title: textOf(video?.title),
      })),
    );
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
    const guideVideos = videos
      .filter((video) => video.youtubeId.trim())
      .map((video, index) => ({
        ...(existingVideos[index] ?? {}),
        youtubeId: video.youtubeId.trim(),
        title: video.title.trim() || (existingVideos[index]?.title ?? null),
      }));
    const existingSkills = Array.isArray(selected.skills) ? selected.skills : [];
    const nextSkills = existingSkills.map((skill: any, index: number) => {
      const draft = skills[index];
      if (!draft) return skill;
      const rawDesc = rawSkillDesc[index] ?? "";
      const nextDesc = resolveText(rawDesc, draft.descAr);
      return {
        ...skill,
        name: skill?.name ? merge(skill.name, draft.nameAr, textEnOf(skill.name)) : draft.nameAr,
        description: skill?.description
          ? merge(skill.description, nextDesc, textEnOf(skill.description))
          : nextDesc,
      };
    });

    const { error } = await supabase
      .from("heroes")
      .update({
        name: merge(selected.name, form.nameAr, form.nameEn),
        hero_title: merge(selected.hero_title, form.titleAr, textEnOf(selected.hero_title)),
        description: merge(
          selected.description,
          resolveText(rawText.descriptionAr, form.descriptionAr),
          resolveText(rawText.descriptionEn, form.descriptionEn),
        ),
        playstyleGuide: merge(selected.playstyleGuide, resolveText(rawText.playstyleAr, form.playstyleAr), textEnOf(selected.playstyleGuide)),
        guideVideos,
        skills: nextSkills,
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
    const resolvedDescAr = resolveText(rawText.descriptionAr, form.descriptionAr);
    const resolvedDescEn = resolveText(rawText.descriptionEn, form.descriptionEn);
    const resolvedPlaystyle = resolveText(rawText.playstyleAr, form.playstyleAr);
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
          <Text style={styles.hint}>
            تاجات الألوان متشالة من الحقول عشان التعديل يبقى مقروء. لو الحقل ماتعدلش بيتحفظ زي ما هو بالألوان، ولو عدّلته بيتحفظ النص الجديد من غير تاجات.
          </Text>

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
          {hasColorTag(resolvedDescAr) && (
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>المعاينة زي ما بتظهر في التطبيق</Text>
              <ColorPreview text={resolvedDescAr} style={styles.preview} />
            </View>
          )}

          <Text style={styles.label}>الوصف (إنجليزي)</Text>
          <TextInput
            value={form.descriptionEn}
            onChangeText={(v) => setForm({ ...form, descriptionEn: v })}
            style={[styles.input, styles.multiline, styles.ltrInput]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />
          {hasColorTag(resolvedDescEn) && (
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>المعاينة زي ما بتظهر في التطبيق</Text>
              <ColorPreview text={resolvedDescEn} style={[styles.preview, styles.ltrInput]} />
            </View>
          )}

          <Text style={styles.label}>أسلوب اللعب (عربي)</Text>
          <TextInput
            value={form.playstyleAr}
            onChangeText={(v) => setForm({ ...form, playstyleAr: v })}
            style={[styles.input, styles.multiline]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />
          {hasColorTag(resolvedPlaystyle) && (
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>المعاينة زي ما بتظهر في التطبيق</Text>
              <ColorPreview text={resolvedPlaystyle} style={styles.preview} />
            </View>
          )}

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>المهارات ({skills.length})</Text>
          </View>
          {skills.length === 0 ? (
            <Text style={styles.hint}>البطل ده مفيهوش مهارات مسجلة.</Text>
          ) : (
            skills.map((skill, index) => {
              const resolvedSkillDesc = resolveText(rawSkillDesc[index] ?? "", skill.descAr);
              return (
              <View key={`skill-${index}`} style={styles.skillBox}>
                <Text style={styles.skillIndex}>مهارة {index + 1}</Text>
                <TextInput
                  value={skill.nameAr}
                  onChangeText={(v) => {
                    const next = [...skills];
                    next[index] = { ...skill, nameAr: v };
                    setSkills(next);
                  }}
                  style={styles.input}
                  placeholder="اسم المهارة"
                  placeholderTextColor={theme.textMuted}
                  maxLength={60}
                />
                <TextInput
                  value={skill.descAr}
                  onChangeText={(v) => {
                    const next = [...skills];
                    next[index] = { ...skill, descAr: v };
                    setSkills(next);
                  }}
                  style={[styles.input, styles.multiline]}
                  placeholder="وصف المهارة"
                  placeholderTextColor={theme.textMuted}
                  multiline
                  maxLength={800}
                  textAlignVertical="top"
                />
                {hasColorTag(resolvedSkillDesc) && (
                  <View style={styles.previewBox}>
                    <Text style={styles.previewLabel}>المعاينة زي ما بتظهر في التطبيق</Text>
                    <ColorPreview text={resolvedSkillDesc} style={styles.preview} />
                  </View>
                )}
              </View>
              );
            })
          )}

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>فيديوهات الشرح ({videos.length})</Text>
            <TouchableOpacity
              onPress={() => setVideos([...videos, { youtubeId: "", title: "" }])}
              style={styles.addButton}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={14} color={theme.primary} />
              <Text style={styles.addText}>إضافة فيديو</Text>
            </TouchableOpacity>
          </View>
          {videos.map((video, index) => (
            <View key={`video-${index}`} style={styles.videoRow}>
              <TextInput
                value={video.youtubeId}
                onChangeText={(v) => {
                  const next = [...videos];
                  next[index] = { ...video, youtubeId: v };
                  setVideos(next);
                }}
                style={[styles.input, styles.videoInput, styles.ltrInput]}
                placeholder="YouTube ID"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
                maxLength={20}
              />
              <TextInput
                value={video.title}
                onChangeText={(v) => {
                  const next = [...videos];
                  next[index] = { ...video, title: v };
                  setVideos(next);
                }}
                style={[styles.input, styles.videoTitle]}
                placeholder="عنوان الفيديو"
                placeholderTextColor={theme.textMuted}
                maxLength={80}
              />
              <TouchableOpacity
                onPress={() => setVideos(videos.filter((_, i) => i !== index))}
                style={styles.removeButton}
                accessibilityRole="button"
                accessibilityLabel="حذف الفيديو"
              >
                <Ionicons name="trash-outline" size={14} color={theme.error} />
              </TouchableOpacity>
            </View>
          ))}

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
    sectionHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: SPACING.sm,
    },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    hint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    previewBox: {
      gap: 4,
      padding: SPACING.sm,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    previewLabel: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    preview: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    skillBox: {
      gap: 6,
      padding: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    skillIndex: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    addButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      minHeight: 32,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    addText: { fontFamily: APP_FONT.semibold, fontSize: TYPE.label, color: theme.primary, writingDirection: "rtl" },
    videoRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    videoInput: { width: 130 },
    videoTitle: { flex: 1 },
    removeButton: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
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
