// src/screens/admin/AdminHeroContentScreen.tsx
//
// «تعديل محتوى الأبطال»: الأدمن والمشرف (بمفتاح ui.edit_heroes) يعدّلوا أي نص
// ظاهر في صفحة البطل — الاسم واللقب والوصف وأسلوب اللعب، المهارات ووصفها،
// فيديوهات الشرح، الأدوار والمسارات والصعوبة، والتلميحات (لحظات القوة،
// الأخطاء الشائعة، امتى تختاره/تتجنبه، القوة والضعف).
//
// التعديلات بتتخزن في جدول hero_content_overrides (حقل لكل صف) وبتتقرأ فوق
// القيمة الأصلية، فالداتا الأصلية ما بتتلمسش و«رجوع للأصل» بيمسح التعديل.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StyleProp,
  TextStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { RouteProp, useRoute } from "@react-navigation/native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import type { Hero } from "../../store/slices/heroesSlice";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import useHasPermission from "../../hooks/useHasPermission";
import { fetchProfilePermissionGrants } from "../../services/permissions";
import {
  getHeroTextList,
  getLaneLabels,
  getRoleLabels,
  localizedText,
  parseSkillDescription,
  stripColorTags,
} from "../../components/heroes/heroData";
import {
  applyHeroOverrides,
  clearHeroOverrides,
  fetchHeroOverrides,
  saveHeroOverrides,
  HeroFieldOverrides,
  HeroOverrideField,
  HeroOverridesByHero,
} from "../../services/heroContentOverrides";

/** نص عربي/إنجليزي جاي من الداتا: ممكن يكون كائن {ar,en} أو نص مباشر. */
type Localized = { ar?: string | null; en?: string | null } | string | null;

interface HeroRow {
  id: string;
  name: Localized;
  hero_title: Localized;
  description: Localized;
  playstyleGuide: unknown;
  guideVideos: unknown;
  skills: unknown;
  role: Hero["role"];
  lane: Hero["lane"];
  difficulty: Localized;
  image_url: string | null;
  [key: string]: unknown;
}

interface SkillDraft {
  nameAr: string;
  descAr: string;
}

interface VideoDraft {
  youtubeId: string;
  title: string;
}

/** الحقول اللي بتتكتب كسطور: كل سطر عنصر واحد. */
type ListFieldKey =
  | "playstyle_tips"
  | "power_spikes"
  | "common_mistakes"
  | "pick_when"
  | "avoid_when"
  | "strengths"
  | "weaknesses";

const LIST_FIELDS: { key: ListFieldKey; label: string; hint?: string }[] = [
  { key: "playstyle_tips", label: "تلميحات أسلوب اللعب", hint: "سطر لكل تلميح" },
  { key: "power_spikes", label: "لحظات القوة", hint: "سطر لكل لحظة" },
  { key: "common_mistakes", label: "أخطاء شائعة", hint: "سطر لكل خطأ" },
  { key: "pick_when", label: "امتى تختاره", hint: "سطر لكل حالة" },
  { key: "avoid_when", label: "امتى تتجنبه", hint: "سطر لكل حالة" },
  { key: "strengths", label: "نقاط القوة", hint: "سطر لكل نقطة" },
  { key: "weaknesses", label: "نقاط الضعف", hint: "سطر لكل نقطة" },
];

const textOf = (value: unknown): string => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "ar" in value) {
    const ar = (value as { ar?: unknown }).ar;
    return typeof ar === "string" ? ar : "";
  }
  return "";
};
const textEnOf = (value: unknown): string => {
  if (!value || typeof value !== "object" || !("en" in value)) return "";
  const en = (value as { en?: unknown }).en;
  return typeof en === "string" ? en : "";
};

// الوصف وأسلوب اللعب مخزّنين فيهم تاجات ألوان (color=#...). بنعرضهم من غير
// تاجات في الحقول عشان الأدمن يقرأ الكلام، وبنرجّع النص الأصلي زي ما هو لو
// الحقل ماتلمسش — فالألوان ماتضيعش من غير ما حد يقصد.
const resolveText = (raw: string, current: string): string => {
  if (!raw) return current.trim();
  return stripColorTags(raw) === current ? raw : current.trim();
};

const hasColorTag = (value: string): boolean => /<color\s*=/i.test(value);

const splitLines = (value: string): string[] =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const linesOf = (value: unknown): string => getHeroTextList(value).join("\n");

// الأدوار والمسارات مخزّنين [{ar,en}] أو نص واحد؛ بنرجّعهم سطور ونبني منهم
// نفس الشكل مع الحفاظ على الإنجليزي القديم لو موجود.
const buildLabels = (originalValue: unknown, lines: string[]) => {
  const raw = originalValue;
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Array.isArray((raw as { all?: unknown }).all)
        ? (raw as { all: unknown[] }).all
        : [raw]
      : [];
  return lines.map((line, index) => {
    const base = list[index];
    const en = base && typeof base === "object" && typeof base.en === "string" ? base.en : "";
    return en ? { ar: line, en } : { ar: line };
  });
};

// مقارنة قيمة الفورم بقيمة الداتا: لو زيها يبقى مفيش تعديل (أو نمسح تعديل قديم).
const stableValue = (value: unknown): string => {
  if (value === null || value === undefined) return "null";
  if (typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableValue).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableValue(record[key])}`)
    .join(",")}}`;
};

const sameValue = (a: unknown, b: unknown): boolean => stableValue(a) === stableValue(b);

// ارتفاع الحقل بيكبر مع النص، عشان السطر الأخير مايتقصّش عند حدود الصندوق.
const fieldHeight = (value: string, min = 96, max = 360): number => {
  const lines = value
    .split("\n")
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 38)), 0);
  return Math.min(max, Math.max(min, lines * 24 + 30));
};

function ColorPreview({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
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
  const canEdit = useHasPermission("ui.edit_heroes");
  const route = useRoute<RouteProp<Record<string, { heroId?: string } | undefined>, string>>();
  const requestedHeroId: string | undefined = route?.params?.heroId
    ? String(route.params.heroId)
    : undefined;

  const [heroes, setHeroes] = useState<HeroRow[]>([]);
  const [overridesByHero, setOverridesByHero] = useState<HeroOverridesByHero>({});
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
  const [roleText, setRoleText] = useState("");
  const [laneText, setLaneText] = useState("");
  const [difficultyText, setDifficultyText] = useState("");
  const [lists, setLists] = useState<Record<ListFieldKey, string>>({
    playstyle_tips: "",
    power_spikes: "",
    common_mistakes: "",
    pick_when: "",
    avoid_when: "",
    strengths: "",
    weaknesses: "",
  });
  const [skills, setSkills] = useState<SkillDraft[]>([]);
  const [videos, setVideos] = useState<VideoDraft[]>([]);
  const [rawText, setRawText] = useState({ descriptionAr: "", descriptionEn: "", playstyleAr: "" });
  const [rawSkillDesc, setRawSkillDesc] = useState<string[]>([]);
  // لو المفتاح جاي من منح شخصي (مش من نوع الحساب) بنقوله كده صريح.
  const [personalGrant, setPersonalGrant] = useState(false);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const userId = data?.session?.user?.id;
      if (!userId) return;
      const grants = await fetchProfilePermissionGrants(userId);
      if (alive) setPersonalGrant(grants["ui.edit_heroes"] === true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [heroesResult, overrides] = await Promise.all([
      supabase
        .from("heroes")
        .select(
          "id,name,hero_title,description,playstyleGuide,guideVideos,skills,role,lane,difficulty,image_url,playstyle_tips,power_spikes,common_mistakes,pick_when,avoid_when,strengths,weaknesses",
        )
        .order("name", { ascending: true }),
      fetchHeroOverrides(),
    ]);
    if (heroesResult.error) {
      Toast.show({
        type: "error",
        text1: "مقدرتش أقرأ الأبطال",
        text2: heroesResult.error.message.slice(0, 80),
      });
      setHeroes([]);
    } else {
      setHeroes((heroesResult.data ?? []) as HeroRow[]);
    }
    setOverridesByHero(overrides);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pick = (hero: HeroRow) => {
    const heroOverrides = overridesByHero[String(hero.id)] ?? {};
    // الفورم بيعرض القيمة الفعّالة (المعدّلة لو موجودة، وإلا الأصلية).
    // HeroRow هو صف الداتا الخام؛ applyHeroOverrides متوقّع Hero، فبنمرّره بالشكل
    // اللي بيقراه (نفس الحقول) ونرجّعه لصف تاني بعد الدمج.
    const effective = applyHeroOverrides(
      hero as unknown as Hero,
      heroOverrides,
    ) as unknown as HeroRow;
    setSelected(hero);
    setConfirmReset(false);
    const raw = {
      descriptionAr: textOf(effective.description),
      descriptionEn: textEnOf(effective.description),
      playstyleAr: textOf(effective.playstyleGuide),
    };
    setRawText(raw);
    setForm({
      nameAr: textOf(effective.name),
      nameEn: textEnOf(effective.name),
      titleAr: textOf(effective.hero_title),
      descriptionAr: stripColorTags(raw.descriptionAr),
      descriptionEn: stripColorTags(raw.descriptionEn),
      playstyleAr: stripColorTags(raw.playstyleAr),
    });
    setRoleText(
      getRoleLabels(effective.role)
        .map((label) => label.ar || label.en || "")
        .filter(Boolean)
        .join("\n"),
    );
    setLaneText(
      getLaneLabels(effective.lane)
        .map((label) => label.ar || label.en || "")
        .filter(Boolean)
        .join("\n"),
    );
    setDifficultyText(
      effective.difficulty == null || effective.difficulty === ""
        ? ""
        : String(effective.difficulty),
    );
    setLists({
      playstyle_tips: linesOf(effective.playstyle_tips),
      power_spikes: linesOf(effective.power_spikes),
      common_mistakes: linesOf(effective.common_mistakes),
      pick_when: linesOf(effective.pick_when),
      avoid_when: linesOf(effective.avoid_when),
      strengths: linesOf(effective.strengths),
      weaknesses: linesOf(effective.weaknesses),
    });
    const rawSkills = Array.isArray(effective.skills) ? effective.skills : [];
    setRawSkillDesc(rawSkills.map((skill) => textOf(skill?.description ?? skill?.skillDesc)));
    setSkills(
      rawSkills.map((skill) => ({
        nameAr: textOf(skill?.name ?? skill?.skillName),
        descAr: stripColorTags(textOf(skill?.description ?? skill?.skillDesc)),
      })),
    );
    const rawVideos = Array.isArray(effective.guideVideos) ? effective.guideVideos : [];
    setVideos(
      rawVideos.map((video) => ({
        youtubeId: (video?.youtubeId ?? video?.videoId ?? "") as string,
        title: textOf(video?.title),
      })),
    );
  };

  // لو الشاشة اتفتحت من صفحة بطل، بنفتح محرره على طول بدل ما نرجع للقايمة.
  const preselected = useRef(false);
  useEffect(() => {
    if (preselected.current || !requestedHeroId || !heroes.length) return;
    const match = heroes.find((hero) => String(hero.id) === requestedHeroId);
    if (match) {
      preselected.current = true;
      pick(match);
    }
    // pick دالة في الكومبوننت وبتتغير كل رندر؛ الحماية من التكرار بـpreselected (ref).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroes, requestedHeroId]);

  const save = async () => {
    if (!selected) return;
    if (!form.nameAr.trim()) {
      Toast.show({ type: "error", text1: "الاسم العربي مطلوب" });
      return;
    }
    const difficultyValue = difficultyText.trim();
    const difficultyNumber = difficultyValue === "" ? null : Number(difficultyValue);
    if (
      difficultyNumber !== null &&
      (Number.isNaN(difficultyNumber) || difficultyNumber < 0 || difficultyNumber > 5)
    ) {
      Toast.show({ type: "error", text1: "الصعوبة من 0 لـ 5" });
      return;
    }
    setSaving(true);
    const original = selected as Record<string, unknown>;
    const merge = (old: unknown, ar: string, en: string) => {
      const base = old && typeof old === "object" ? old : {};
      return { ...base, ar: ar.trim(), en: en.trim() };
    };
    const existingVideos = Array.isArray(original.guideVideos) ? original.guideVideos : [];
    const guideVideos = videos
      .filter((video) => video.youtubeId.trim())
      .map((video, index) => ({
        ...(existingVideos[index] ?? {}),
        youtubeId: video.youtubeId.trim(),
        title: video.title.trim() || (existingVideos[index]?.title ?? null),
      }));
    const existingSkills = Array.isArray(original.skills) ? original.skills : [];
    const nextSkills = existingSkills.map((skill, index: number) => {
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

    const candidate: Record<string, unknown> = {
      name: merge(original.name, form.nameAr, form.nameEn),
      hero_title: merge(original.hero_title, form.titleAr, textEnOf(original.hero_title)),
      description: merge(
        original.description,
        resolveText(rawText.descriptionAr, form.descriptionAr),
        resolveText(rawText.descriptionEn, form.descriptionEn),
      ),
      playstyleGuide: merge(
        original.playstyleGuide,
        resolveText(rawText.playstyleAr, form.playstyleAr),
        textEnOf(original.playstyleGuide),
      ),
      skills: nextSkills,
      guideVideos,
      role: buildLabels(original.role, splitLines(roleText)),
      lane: buildLabels(original.lane, splitLines(laneText)),
      difficulty: difficultyNumber,
    };
    for (const field of LIST_FIELDS) {
      candidate[field.key] = splitLines(lists[field.key]);
    }

    const existingOverrides = overridesByHero[String(selected.id)] ?? {};
    const toSave: HeroFieldOverrides = {};
    const toClear: HeroOverrideField[] = [];
    for (const [field, value] of Object.entries(candidate)) {
      if (sameValue(value, original[field])) {
        if (field in existingOverrides) toClear.push(field as HeroOverrideField);
        continue;
      }
      toSave[field as HeroOverrideField] = value;
    }

    const saveError = await saveHeroOverrides(String(selected.id), toSave);
    if (saveError) {
      setSaving(false);
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: saveError.slice(0, 90) });
      return;
    }
    if (toClear.length) {
      const clearError = await clearHeroOverrides(String(selected.id), toClear);
      if (clearError) {
        setSaving(false);
        Toast.show({
          type: "error",
          text1: "تم الحفظ، لكن لم تُمسح التعديلات القديمة",
          text2: clearError.slice(0, 90),
        });
        return;
      }
    }
    setSaving(false);
    Toast.show({
      type: "success",
      text1: toSave ? "تم الحفظ" : "لا يوجد تغيير",
      text2: toSave ? "هيظهر في التطبيق بعد إعادة التحميل." : undefined,
    });
    setSelected(null);
    await load();
  };

  const resetToOriginal = async () => {
    if (!selected) return;
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setResetting(true);
    const error = await clearHeroOverrides(String(selected.id));
    setResetting(false);
    setConfirmReset(false);
    if (error) {
      Toast.show({ type: "error", text1: "مقدرتش أرجّع الأصل", text2: error.slice(0, 90) });
      return;
    }
    Toast.show({ type: "success", text1: "رجعت للأصل" });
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
            نوع حسابك لا يملك صلاحية ui.edit_heroes. ويمكن للإدارة فتحها من «تعديل الصلاحيات».
          </Text>
        </View>
      </View>
    );
  }

  if (selected) {
    const resolvedDescAr = resolveText(rawText.descriptionAr, form.descriptionAr);
    const resolvedDescEn = resolveText(rawText.descriptionEn, form.descriptionEn);
    const resolvedPlaystyle = resolveText(rawText.playstyleAr, form.playstyleAr);
    const overrideCount = Object.keys(overridesByHero[String(selected.id)] ?? {}).length;
    return (
      <View style={styles.container}>
        <CustomHeader
          title={textOf(selected.name) || "تعديل بطل"}
          subtitle="محتوى البطل"
          canGoBack
        />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.heroHead}>
            <ImageWithFallback uri={selected.image_url} style={styles.avatar} contentFit="cover" />
            <Text style={styles.heroName}>{textOf(selected.name)}</Text>
          </View>
          {personalGrant ? (
            <View style={styles.grantBanner}>
              <Ionicons name="key-outline" size={14} color={theme.primary} />
              <Text style={styles.grantBannerText}>
                هذا المفتاح مفتوح لك أنت — منح شخصي من الإدارة.
              </Text>
            </View>
          ) : null}
          <Text style={styles.hint}>
            تُحفظ التعديلات في جدول التعديلات وتُقرأ فوق النص الأصلي — الأصل لا يُمس.
            {overrideCount > 0 ? ` فيه ${overrideCount} حقل معدّل على البطل ده.` : ""}
          </Text>

          <Text style={styles.label}>الاسم بالعربي</Text>
          <TextInput
            value={form.nameAr}
            onChangeText={(v) => setForm({ ...form, nameAr: v })}
            style={styles.input}
            maxLength={60}
          />

          <Text style={styles.label}>الاسم بالإنجليزي</Text>
          <TextInput
            value={form.nameEn}
            onChangeText={(v) => setForm({ ...form, nameEn: v })}
            style={[styles.input, styles.ltrInput]}
            maxLength={60}
          />

          <Text style={styles.label}>اللقب</Text>
          <TextInput
            value={form.titleAr}
            onChangeText={(v) => setForm({ ...form, titleAr: v })}
            style={styles.input}
            maxLength={80}
          />

          <Text style={styles.label}>الوصف (عربي)</Text>
          <TextInput
            value={form.descriptionAr}
            onChangeText={(v) => setForm({ ...form, descriptionAr: v })}
            style={[styles.input, styles.multiline, { minHeight: fieldHeight(form.descriptionAr) }]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />
          {hasColorTag(resolvedDescAr) && (
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>معاينة كما تظهر في التطبيق</Text>
              <ColorPreview text={resolvedDescAr} style={styles.preview} />
            </View>
          )}

          <Text style={styles.label}>الوصف (إنجليزي)</Text>
          <TextInput
            value={form.descriptionEn}
            onChangeText={(v) => setForm({ ...form, descriptionEn: v })}
            style={[
              styles.input,
              styles.multiline,
              styles.ltrInput,
              { minHeight: fieldHeight(form.descriptionEn) },
            ]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />
          {hasColorTag(resolvedDescEn) && (
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>معاينة كما تظهر في التطبيق</Text>
              <ColorPreview text={resolvedDescEn} style={[styles.preview, styles.ltrInput]} />
            </View>
          )}

          <Text style={styles.label}>أسلوب اللعب (عربي)</Text>
          <TextInput
            value={form.playstyleAr}
            onChangeText={(v) => setForm({ ...form, playstyleAr: v })}
            style={[styles.input, styles.multiline, { minHeight: fieldHeight(form.playstyleAr) }]}
            multiline
            maxLength={1200}
            textAlignVertical="top"
          />
          {hasColorTag(resolvedPlaystyle) && (
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>معاينة كما تظهر في التطبيق</Text>
              <ColorPreview text={resolvedPlaystyle} style={styles.preview} />
            </View>
          )}

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>الأدوار والمسارات والصعوبة</Text>
          </View>
          <Text style={styles.label}>الأدوار</Text>
          <TextInput
            value={roleText}
            onChangeText={setRoleText}
            style={[styles.input, styles.multilineSmall]}
            multiline
            placeholder="سطر لكل دور"
            placeholderTextColor={theme.textMuted}
            maxLength={300}
            textAlignVertical="top"
          />
          <Text style={styles.label}>المسارات</Text>
          <TextInput
            value={laneText}
            onChangeText={setLaneText}
            style={[styles.input, styles.multilineSmall]}
            multiline
            placeholder="سطر لكل مسار"
            placeholderTextColor={theme.textMuted}
            maxLength={300}
            textAlignVertical="top"
          />
          <Text style={styles.label}>الصعوبة (0 - 5)</Text>
          <TextInput
            value={difficultyText}
            onChangeText={(v) => setDifficultyText(v.replace(/[^\d]/g, "").slice(0, 1))}
            style={[styles.input, styles.ltrInput]}
            keyboardType="number-pad"
            maxLength={1}
            placeholder="3"
            placeholderTextColor={theme.textMuted}
          />

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>المهارات ({skills.length})</Text>
          </View>
          {skills.length === 0 ? (
            <Text style={styles.hint}>لا توجد مهارات مسجلة لهذا البطل.</Text>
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
                    style={[
                      styles.input,
                      styles.multiline,
                      { minHeight: fieldHeight(skill.descAr) },
                    ]}
                    placeholder="وصف المهارة"
                    placeholderTextColor={theme.textMuted}
                    multiline
                    maxLength={800}
                    textAlignVertical="top"
                  />
                  {hasColorTag(resolvedSkillDesc) && (
                    <View style={styles.previewBox}>
                      <Text style={styles.previewLabel}>معاينة كما تظهر في التطبيق</Text>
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

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>التلميحات والنصوص الإضافية</Text>
          </View>
          <Text style={styles.hint}>
            يتحول كل سطر إلى عنصر مستقل في صفحة البطل. اترك الحقل فارغًا إن لم ترده أن يظهر.
          </Text>
          {LIST_FIELDS.map((field) => (
            <View key={field.key} style={styles.listField}>
              <Text style={styles.label}>{field.label}</Text>
              <TextInput
                value={lists[field.key]}
                onChangeText={(v) => setLists({ ...lists, [field.key]: v })}
                style={[
                  styles.input,
                  styles.multiline,
                  { minHeight: fieldHeight(lists[field.key]) },
                ]}
                multiline
                placeholder={field.hint}
                placeholderTextColor={theme.textMuted}
                maxLength={1200}
                textAlignVertical="top"
              />
            </View>
          ))}

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.disabledButton]}
            onPress={() => void save()}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving ? (
              <ActivityIndicator color={theme.onPrimaryFill} />
            ) : (
              <Text style={styles.primaryText}>حفظ</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.ghostButton, resetting && styles.disabledButton]}
            onPress={() => void resetToOriginal()}
            disabled={resetting}
            accessibilityRole="button"
          >
            {resetting ? (
              <ActivityIndicator color={theme.textPrimary} />
            ) : (
              <Text style={styles.ghostText}>
                {confirmReset
                  ? "متأكد؟ اضغط مرة أخرى لمسح كل التعديلات"
                  : "رجوع للأصل (مسح التعديلات)"}
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.ghostButton}
            onPress={() => setSelected(null)}
            accessibilityRole="button"
          >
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
          <View style={styles.center}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : (
          filtered.map((hero) => {
            const editedCount = Object.keys(overridesByHero[String(hero.id)] ?? {}).length;
            return (
              <TouchableOpacity
                key={hero.id}
                style={styles.row}
                onPress={() => pick(hero)}
                accessibilityRole="button"
              >
                <ImageWithFallback
                  uri={hero.image_url}
                  style={styles.rowAvatar}
                  contentFit="cover"
                />
                <Text style={styles.rowName} numberOfLines={1}>
                  {localizedText(hero.name, "")}
                </Text>
                {editedCount > 0 ? (
                  <View style={styles.editedChip}>
                    <Text style={styles.editedChipText}>معدّل {editedCount}</Text>
                  </View>
                ) : null}
                <Ionicons name="chevron-back" size={15} color={theme.textMuted} />
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.sm, paddingTop: SCREEN_TOP_GAP },
    lockedBox: { padding: SPACING.xl, alignItems: "center", gap: SPACING.sm },
    lockedText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    heroHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      marginBottom: SPACING.xs,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.sm,
      backgroundColor: theme.surfaceElevated,
    },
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
    multilineSmall: { minHeight: 64 },
    listField: { gap: 4 },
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
    grantBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 8,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    grantBannerText: {
      flex: 1,
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.primary,
      textAlign: "right",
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
    addText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.primary,
      writingDirection: "rtl",
    },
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
    primaryText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    disabledButton: { opacity: 0.6 },
    ghostButton: {
      minHeight: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    ghostText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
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
    rowAvatar: {
      width: 34,
      height: 34,
      borderRadius: RADIUS.sm,
      backgroundColor: theme.surfaceElevated,
    },
    rowName: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    editedChip: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    editedChipText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
  });
