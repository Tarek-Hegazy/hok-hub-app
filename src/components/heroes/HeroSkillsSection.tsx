import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
  Linking,
  LayoutChangeEvent,
} from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { Ionicons } from "@expo/vector-icons";

import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE, TYPOGRAPHY } from "../../theme/typography";
import CollapsibleSection from "../shared/CollapsibleSection";
import ImageWithFallback from "../shared/ImageWithFallback";
import { PatchFieldRow } from "../patch/PatchChangeCard";
import { usePatchNotes } from "../../hooks/usePatchNotes";
import {
  PatchFieldChange,
  PatchSkillChange,
  attachHeroData,
  skillIndexForLabel,
} from "../../lib/patchNotes";
import { decodeUnicodeEscapes, getHeroSkills, getSkillTagPresentation } from "./heroData";
import SkillDescriptionText from "./SkillDescriptionText";
import { RADIUS, BORDER } from "../../theme/layout";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";

declare const require: (moduleName: string) => {
  WebView: React.ComponentType<{ [key: string]: unknown }>;
};
const NativeWebView = Platform.OS === "web" ? null : require("react-native-webview").WebView;

interface Props {
  skills: Hero["skills"];
  /** البطل صاحب الشاشة — بيستخدم لربط تعديلات الموسم بمهاراته. */
  hero?: Hero;
}

export default function HeroSkillsSection({ skills, hero }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  // فيديو المهارة بيتفتح في مشغل جوه التطبيق؛ من غير نت المشغل كان بيفضل فاضي.
  const isConnected = useNetworkStatus();
  const [selectedIndex, setSelectedIndex] = useState(0);
  // عرض صف المهارات المقاس فعليًا: الخانة بتتظبط عليه عشان ٥ أيقونات (مهارة ١،
  // ٢، قصوى، الكامنة) تدخل في سطر واحد بدل ما الكامنة تنزل لوحدها — على شاشة
  // ٣٦٠dp العرض الداخلي ٣١٢ وكانت ٥×٦٤ + المسافات = ٣٤٤ فمش بتدخل.
  const [rowWidth, setRowWidth] = useState(0);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [videoError, setVideoError] = useState(false);
  // النسخة الإنجليزية من نفس فيديو المهارة. الداتا فيها نسختين (AR وEN)،
  // و١٦٥ رابط عربي بيرجع 404 على سيرفر اللعبة — فلو العربي فشل بنجرّب الإنجليزي
  // قبل ما نقول للمستخدم إن الفيديو مش شغال.
  const [videoFallbackUri, setVideoFallbackUri] = useState<string | null>(null);

  /** فشل تشغيل: بنجرّب النسخة الإنجليزية مرة واحدة، وبعدها بنعرض «فتح الفيديو». */
  const handleVideoError = () => {
    if (videoFallbackUri) {
      setVideoUri(videoFallbackUri);
      setVideoFallbackUri(null);
      setVideoError(false);
      return;
    }
    setVideoError(true);
  };
  // الترتيب في الداتا بيبدأ بالمهارة الكامنة، فالصف كان بيعرضها أقصى اليمين
  // والمهارة الأولى بعدها. القاعدة: مهارة ١ تبدأ من اليمين، وبعدها ٢ و٣
  // فقصوى، والكامنة آخر واحدة على الشمال.
  // الداتا بتحط مهارات كل هيئة ورا بعضها (skillIndex بيرجع لـ٠ مع كل هيئة).
  // كل كتلة = هيئة، وبتتعرض في صف لوحدها بعنوانها: مهارة ١، ٢، ٣، قصوى،
  // الكامنة — من غير ما تتقسم على صفوف منفصلة حسب النوع.
  const skillGroups = useMemo(() => {
    const raw = getHeroSkills(skills);
    const cleanText = (value: unknown) =>
      typeof value === "string" ? value.replace(/<[^>]+>/g, "").trim() : "";
    const titles = ["الهيئة الأساسية", "الهيئة الثانية", "الهيئة الثالثة", "الهيئة الرابعة"];
    const byRank = (a: (typeof raw)[number], b: (typeof raw)[number]) => {
      const rank = (skill: (typeof raw)[number]) => {
        if (skill.isPassive || skill.skillType === "passive") return 900;
        if (skill.isUlt || skill.skillType === "ultimate") return 800;
        return skill.skillIndex ?? 0;
      };
      return rank(a) - rank(b);
    };
    const readFormName = (list: typeof raw): string | null => {
      for (const skill of list) {
        const value = (skill as { formName?: unknown }).formName;
        if (typeof value === "string" && value.trim()) return value.trim();
        if (value && typeof value === "object") {
          const ar = (value as { ar?: unknown }).ar;
          if (typeof ar === "string" && ar.trim()) return ar.trim();
        }
      }
      return null;
    };
    // إزالة التكرار الحرفي الوحيد المسموح: الكامنة لما تتكرر بنفس الاسم والصورة
    // والوصف في أكتر من هيئة (طلب طارق — أي اختلاف = مهارة حقيقية).
    const seenPassive = new Set<string>();
    const dedupePassive = (list: typeof raw) =>
      list.filter((skill) => {
        const isPassive = skill.isPassive || skill.skillType === "passive";
        if (!isPassive) return true;
        const key = [
          skill.name?.ar ?? "",
          skill.image_url ?? "",
          cleanText(skill.description?.ar),
        ].join("|");
        if (seenPassive.has(key)) return false;
        seenPassive.add(key);
        return true;
      });

    // ١) المصدر الأول: formIndex/formName اللي بقوا متخزنين في الداتا نفسها.
    const hasFormIndex = raw.some(
      (skill) => typeof (skill as { formIndex?: unknown }).formIndex === "number",
    );
    if (hasFormIndex) {
      const buckets = new Map<number, typeof raw>();
      for (const skill of raw) {
        const index = (skill as { formIndex?: number }).formIndex;
        const key = typeof index === "number" ? index : 1;
        const list = buckets.get(key);
        if (list) list.push(skill);
        else buckets.set(key, [skill]);
      }
      const ordered = Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]);
      const groups = ordered
        .map(([, list], position) => {
          const skillsInForm = dedupePassive(list).slice().sort(byRank);
          const fromData = readFormName(list);
          return {
            title:
              ordered.length > 1
                ? (fromData ?? titles[position] ?? `الهيئة ${position + 1}`)
                : null,
            skills: skillsInForm,
          };
        })
        .filter((group) => group.skills.length > 0);
      return { groups };
    }

    // ٢) fallback: داتا قديمة من غير الحقول — بنقسّمها كتل من رجوع skillIndex
    // لصفر، واسم الهيئة من بادئة الأسماء لو موجودة، وإلا من الترتيب.
    const chunks: (typeof raw)[] = [];
    let current: typeof raw = [];
    let lastIndex: number | null = null;
    for (const skill of raw) {
      const index = typeof skill.skillIndex === "number" ? skill.skillIndex : null;
      if (lastIndex !== null && index !== null && index <= lastIndex && current.length) {
        chunks.push(current);
        current = [];
      }
      current.push(skill);
      lastIndex = index;
    }
    if (current.length) chunks.push(current);

    const dataTitle = (chunk: typeof raw): string | null => {
      const names = chunk
        .filter((skill) => !(skill.isPassive || skill.skillType === "passive"))
        .map((skill) => (skill.name?.ar ?? "").trim())
        .filter(Boolean);
      if (names.length < 2) return null;
      const sepIndex = names[0].search(/[:：]/);
      if (sepIndex <= 0) return null;
      const prefix = names[0].slice(0, sepIndex).trim();
      if (!prefix) return null;
      return names.every((name) => name.slice(0, sepIndex).trim() === prefix) ? prefix : null;
    };

    const groups = chunks
      .map((chunk, index) => ({
        title:
          chunks.length > 1 ? (dataTitle(chunk) ?? titles[index] ?? `الهيئة ${index + 1}`) : null,
        skills: dedupePassive(chunk).slice().sort(byRank),
      }))
      .filter((group) => group.skills.length > 0);
    return { groups };
  }, [skills]);

  const normalizedSkills = useMemo(
    () => skillGroups.groups.flatMap((group) => group.skills),
    [skillGroups],
  );
  // الصف بقى بيلفّ (wrap) بدل السكرول الأفقي، فمفيش حاجة نمرّرها لآخره.

  // ٥ خانات في السطر على أي عرض: المسافة بين الخانات ٤، والخانة بتتحسب من عرض
  // الصف نفسه (الحد الأقصى ٦٤ زي التصميم الأصلي)، والأيقونة بتكبر/تصغر معاها
  // عشان المسافات الجانبية تفضل صغيرة وماتاكلش سطر كامل.
  const TAB_GAP = 4;
  const tabWidth =
    rowWidth > 0 ? Math.max(44, Math.min(64, Math.floor((rowWidth - 4 * TAB_GAP - 2) / 5))) : 64;
  const tabPadding = tabWidth >= 62 ? 4 : tabWidth >= 52 ? 2 : 1;
  const skillIconSize = Math.max(38, Math.min(50, tabWidth - 2 * tabPadding - 2));
  const onRowLayout = (event: LayoutChangeEvent) => {
    const width = Math.round(event.nativeEvent.layout.width);
    if (width > 0 && Math.abs(width - rowWidth) > 1) setRowWidth(width);
  };

  // تعديلات الموسم الحالي على مهارات البطل ده، مربوطة بأيقونة واسم المهارة
  // اللي في التطبيق. مصدرها نفس ملفات الباتش نوتس بتاعة سجل التعديلات.
  const { seasons: patchSeasons } = usePatchNotes();
  const recentSeason = useMemo(() => {
    if (!hero) return null;
    const heroNameEn = (hero.name as { en?: string } | undefined)?.en;
    for (const season of patchSeasons) {
      const match = season.heroes.find(
        (item) =>
          String(item.heroId) === String(hero.id) || (!!heroNameEn && item.nameEn === heroNameEn),
      );
      if (!match) continue;
      const filled = attachHeroData(match, hero);
      const byIndex = new Map<number, PatchSkillChange>();
      filled.skills.forEach((skill) => {
        const index = skillIndexForLabel(skill.skillLabelEn, normalizedSkills);
        if (index >= 0 && !byIndex.has(index)) byIndex.set(index, skill);
      });
      if (byIndex.size === 0) continue;
      return { season, byIndex };
    }
    return null;
  }, [hero, patchSeasons, normalizedSkills]);

  const skillListKey = normalizedSkills
    .map(
      (skill, index) =>
        `${skill.id ?? ""}:${skill.skillId ?? ""}:${skill.skillIndex ?? index}:${skill.image_url ?? ""}`,
    )
    .join("|");

  useEffect(() => {
    setSelectedIndex(0);
  }, [skillListKey]);

  if (!normalizedSkills.length) {
    return null;
  }

  const safeIndex = Math.min(selectedIndex, normalizedSkills.length - 1);
  const selectedSkill = normalizedSkills[safeIndex];
  const recentChanges = recentSeason?.byIndex.get(safeIndex)?.changes ?? [];

  const getSkillLabel = (skill: (typeof normalizedSkills)[number], index: number) => {
    if (skill.isPassive || skill.skillType === "passive") return "\u0643\u0627\u0645\u0646\u0629";
    if (skill.isUlt || skill.skillType === "ultimate") return "\u0642\u0635\u0648\u0649";
    return `\u0645\u0647\u0627\u0631\u0629 ${skill.skillIndex || index + 1}`;
  };

  // تفاصيل المهارة المختارة بتترسم جوه كتلة الهيئة اللي فيها المهارة نفسها،
  // مش آخر الكارت: الوصف كان بينزل تحت كل الصفوف ويطلع برة الشاشة.
  const selectedDetails = (
    <View style={styles.skillDetails}>
      {/* <ImageWithFallback
        uri={selectedSkill.image_url}
        style={styles.mainSkillImage}
        contentFit="cover"
      /> */}

      <Text style={styles.skillName}>{decodeUnicodeEscapes(selectedSkill.name?.ar, "مهارة")}</Text>

      {!!selectedSkill.tags?.length && (
        <View style={styles.tagsContainer}>
          {selectedSkill.tags.map((tag, index) => {
            const presentation = getSkillTagPresentation(
              tag,
              theme.textPrimary,
              theme.badgeBackground,
            );
            if (!presentation.label) return null;
            return (
              <View
                key={`${presentation.label}-${index}`}
                style={[styles.tag, { backgroundColor: presentation.backgroundColor }]}
              >
                <Text style={[styles.tagText, { color: presentation.textColor }]}>
                  {presentation.label}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <SkillDescriptionText
        description={selectedSkill.description}
        style={styles.skillDescription}
      />
      {(selectedSkill.isPassive ||
        selectedSkill.isUlt ||
        selectedSkill.skillType ||
        selectedSkill.cooldown ||
        selectedSkill.skillCd) && (
        <Text style={styles.skillDescription}>
          {decodeUnicodeEscapes(
            getSkillTypeLabel(selectedSkill, selectedIndex),
            `مهارة ${selectedIndex + 1}`,
          )}
          {selectedSkill.cooldown || selectedSkill.skillCd
            ? ` \u2022 \u0648\u0642\u062a \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631 ${formatCooldown(selectedSkill.cooldown || selectedSkill.skillCd)}`
            : ""}
        </Text>
      )}
      {recentChanges.length > 0 ? (
        <View style={styles.recentBox}>
          <View style={styles.recentHead}>
            <Text style={styles.recentTitle}>تعديلات حديثة</Text>
            <Text style={styles.recentSeason}>
              {recentSeason?.season.season ? `الموسم ${recentSeason.season.season}` : ""}
            </Text>
          </View>
          {recentChanges.map((change: PatchFieldChange, index: number) => (
            <PatchFieldRow
              key={change.id ?? `${change.field}-${index}`}
              change={change}
              last={index === recentChanges.length - 1}
            />
          ))}
        </View>
      ) : null}
      {(selectedSkill.skillVideo || selectedSkill.defaultSkillVideo) && (
        <TouchableOpacity
          onPress={() => {
            const toUri = (value: string) =>
              /^https?:\/\//i.test(value) ? value : `https://www.youtube.com/embed/${value}`;
            // الداتا: ١٦٥ رابط عربي بيرجع 404 من سيرفر اللعبة، وكل النسخ
            // الإنجليزية شغالة (mp4). فالإنجليزي هو الأساسي، والعربي بديل.
            const primary = selectedSkill.defaultSkillVideo || selectedSkill.skillVideo || "";
            const backup = selectedSkill.skillVideo || "";
            setVideoError(false);
            setVideoUri(toUri(primary));
            setVideoFallbackUri(backup && backup !== primary ? toUri(backup) : null);
          }}
          style={styles.videoButton}
        >
          <Ionicons name="play-circle" size={19} color={theme.onPrimaryFill} />
          <Text style={styles.videoButtonText}>فيديو المهارة</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <CollapsibleSection title="المهارات" defaultExpanded>
      <View style={styles.container}>
        {/* Skills Tabs */}

        {skillGroups.groups.map((group, groupIndex) => {
          // رقم أول مهارة في المجموعة داخل القائمة المسطّحة، عشان الاختيار
          // يفضل شغال بالرقم العام زي ما هو.
          const offset = skillGroups.groups
            .slice(0, groupIndex)
            .reduce((total, item) => total + item.skills.length, 0);
          // المهارة المختارة في الهيئة دي؟ يبقى كارت تفاصيلها بيتحط تحتها فورًا.
          const selectedInGroup = safeIndex >= offset && safeIndex < offset + group.skills.length;
          return (
            <View key={group.title ?? `skill-group-${groupIndex}`}>
              {group.title ? <Text style={styles.formTitle}>{group.title}</Text> : null}
              <View style={styles.tabsWrap} onLayout={onRowLayout}>
                {group.skills.map((skill, indexInGroup) => {
                  const index = offset + indexInGroup;
                  const active = safeIndex === index;

                  return (
                    <TouchableOpacity
                      key={`${skill.id}-${index}`}
                      activeOpacity={0.9}
                      style={[
                        styles.skillTab,
                        { width: tabWidth, paddingHorizontal: tabPadding },
                        active && styles.skillTabActive,
                      ]}
                      onPress={() => setSelectedIndex(index)}
                    >
                      <View style={styles.skillIconWrap}>
                        <ImageWithFallback
                          uri={skill.image_url || undefined}
                          style={[
                            styles.skillTabImage,
                            { width: skillIconSize, height: skillIconSize },
                            active && styles.skillTabImageActive,
                          ]}
                          contentFit="cover"
                        />
                        {/* شارة التعديل: المهارة دي اتغيرت في الموسم الحالي */}
                        {recentSeason?.byIndex.get(index) ? (
                          <View style={styles.patchDot}>
                            <Text style={styles.patchDotText}>
                              {recentSeason.byIndex.get(index)?.changes.length}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View
                        style={[
                          styles.skillBadge,
                          { maxWidth: tabWidth },
                          active && styles.skillBadgeActive,
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="clip"
                          style={[styles.skillBadgeText, active && styles.skillBadgeTextActive]}
                        >
                          {decodeUnicodeEscapes(
                            getSkillLabel(skill, indexInGroup),
                            `مهارة ${indexInGroup + 1}`,
                          )}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {selectedInGroup ? selectedDetails : null}
              {groupIndex < skillGroups.groups.length - 1 ? (
                <View style={styles.groupSeparator} />
              ) : null}
            </View>
          );
        })}
      </View>
      <ToastAwareModal
        visible={!!videoUri}
        animationType="fade"
        transparent
        onRequestClose={() => setVideoUri(null)}
      >
        <View style={styles.videoOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setVideoUri(null)} />
          <View style={styles.videoModal}>
            <TouchableOpacity
              accessibilityLabel="إغلاق"
              style={styles.videoClose}
              onPress={() => setVideoUri(null)}
            >
              <Ionicons name="close" size={28} color={theme.textPrimary} />
            </TouchableOpacity>
            {isConnected === false ? (
              <View style={styles.videoFallback}>
                <Text style={styles.videoFallbackText}>
                  لا يوجد اتصال بالإنترنت لتشغيل الفيديو.
                </Text>
              </View>
            ) : null}
            {isConnected !== false &&
              videoUri &&
              Platform.OS === "web" &&
              React.createElement(
                (videoUri.toLowerCase().includes(".mp4") ? "video" : "iframe") as React.ElementType,
                videoUri.toLowerCase().includes(".mp4")
                  ? {
                      src: videoUri,
                      controls: true,
                      autoPlay: true,
                      playsInline: true,
                      onError: handleVideoError,
                      style: {
                        width: "100%",
                        height: "100%",
                        backgroundColor: theme.mediaBackdrop,
                      },
                    }
                  : {
                      src: videoUri,
                      allow: "autoplay; fullscreen; picture-in-picture",
                      allowFullScreen: true,
                      onError: handleVideoError,
                      style: {
                        width: "100%",
                        height: "100%",
                        border: 0,
                        backgroundColor: theme.mediaBackdrop,
                      },
                    },
              )}
            {isConnected !== false && videoUri && NativeWebView && (
              <NativeWebView
                source={
                  videoUri.toLowerCase().includes(".mp4")
                    ? {
                        html: `<html><body style="margin:0;background:${theme.mediaBackdrop}"><video src="${videoUri.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" controls autoplay playsinline onerror="window.ReactNativeWebView.postMessage('video-error')" style="width:100vw;height:100vh"></video></body></html>`,
                      }
                    : { uri: videoUri }
                }
                style={styles.videoPlayer}
                allowsFullscreenVideo
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                onError={handleVideoError}
                onMessage={(event: { nativeEvent: { data: string } }) => {
                  if (event.nativeEvent.data === "video-error") handleVideoError();
                }}
              />
            )}
            {videoError && videoUri && (
              <View style={styles.videoFallback}>
                <Text style={styles.videoFallbackText}>هذا الفيديو غير متاح داخل التطبيق.</Text>
                <TouchableOpacity
                  onPress={() => void Linking.openURL(videoUri)}
                  accessibilityRole="button"
                  style={styles.videoFallbackButton}
                >
                  <Ionicons name="open-outline" size={16} color={theme.onPrimaryFill} />
                  <Text style={styles.videoFallbackButtonText}>فتح الفيديو</Text>
                </TouchableOpacity>
                <Text style={styles.videoFallbackHint}>سيُفتح خارج التطبيق في المتصفح</Text>
              </View>
            )}
          </View>
        </View>
      </ToastAwareModal>
    </CollapsibleSection>
  );
}

function formatCooldown(value: unknown): string {
  const text = decodeUnicodeEscapes(String(value ?? ""))
    .replace(/^\s*\d+\s*\u2022\s*/, "")
    .replace(/^CD\s*/i, "")
    .trim();
  const numeric = text.match(/^(\d+(?:\.\d+)?)(\s*(?:ms|milliseconds?))?$/i);
  if (!numeric) return text;
  const amount = Number(numeric[1]);
  const seconds = numeric[2] || amount >= 1000 ? amount / 1000 : amount;
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)} \u062b\u0627\u0646\u064a\u0629`;
}

function getSkillTypeLabel(skill: ReturnType<typeof getHeroSkills>[number], index: number): string {
  if (skill.isPassive || skill.skillType?.toLowerCase() === "passive")
    return "\u0643\u0627\u0645\u0646\u0629";
  if (skill.isUlt || ["ultimate", "ult"].includes(skill.skillType?.toLowerCase() || ""))
    return "\u0642\u0635\u0648\u0649";
  if (skill.skillType?.toLowerCase() === "morph") return "\u062a\u062d\u0648\u0644";
  return `\u0645\u0647\u0627\u0631\u0629 ${skill.skillIndex || index + 1}`;
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      width: "100%",
      minWidth: 0,
      overflow: "hidden",
      backgroundColor: "transparent",
      borderWidth: 0,
      padding: 2,
    },

    // بيلفّ بدل ما يقص: كل أيقونة بتظهر كاملة مهما كان عدد المهارات.
    tabsWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 4,
      paddingVertical: 2,
    },
    tabsContainer: {
      flexDirection: "row-reverse",
      gap: 6,
      paddingHorizontal: 0,
      paddingVertical: 2,
    },

    formTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 12,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 6,
      marginBottom: 2,
    },
    tabsScroll: { width: "100%", flexGrow: 0, flexShrink: 1 },

    skillIconWrap: { position: "relative" },
    patchDot: {
      position: "absolute",
      top: -3,
      right: -3,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 3,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primary,
      borderWidth: BORDER.hairline,
      borderColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    patchDotText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 9,
      lineHeight: 12,
      color: theme.onPrimaryFill,
    },
    recentBox: {
      marginTop: 10,
      paddingHorizontal: 11,
      paddingTop: 9,
      paddingBottom: 4,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      backgroundColor: theme.card,
    },
    recentHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 2,
    },
    recentTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.primary,
      writingDirection: "rtl",
    },
    recentSeason: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    skillTab: {
      // العرض الفعلي بييجي من قياس الصف (tabWidth)؛ ٦٤ قيمة ابتدائية.
      width: 64,
      flexShrink: 0,
      alignItems: "center",
      minWidth: 0,
      paddingVertical: 5,
      paddingHorizontal: 4,
      borderRadius: RADIUS.chip,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
      backgroundColor: "transparent",
      opacity: 0.86,
    },

    skillTabActive: {
      opacity: 1,
      borderBottomColor: theme.primary,
    },

    skillTabImage: {
      width: 50,
      height: 50,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
    },

    skillTabImageActive: {
      borderWidth: 3,
      borderColor: theme.accent,
    },

    skillBadge: {
      marginTop: 6,
      // اللبن ما يعديش عرض الخانة (بييجي من tabWidth): «مهارة قصوى» كان أعرض
      // من الخانة فاللبنات كانت تتراكب على بعضها في الصفوف الملفوفة.
      maxWidth: 64,
      alignSelf: "center",
      backgroundColor: "transparent",
      borderWidth: 0,

      paddingHorizontal: 4,
      paddingVertical: 4,
      borderRadius: RADIUS.pill,
    },

    skillBadgeActive: {
      backgroundColor: theme.badgeBackground,
      borderColor: theme.primary,
      borderWidth: BORDER.hairline,
    },

    skillBadgeText: {
      ...TYPOGRAPHY.badge,
      color: theme.textSecondary,
    },

    skillBadgeTextActive: {
      color: theme.textPrimary,
    },

    skillTabName: {
      ...TYPOGRAPHY.badge,

      marginTop: 4,

      color: theme.textSecondary,

      textAlign: "center",
    },

    skillTabNameActive: {
      color: theme.textPrimary,
    },

    separator: {
      height: 1,

      backgroundColor: theme.separator,

      marginVertical: 14,
    },
    // خط رفيع بين هيئة وهيئة، مش بين كل صف والكارت اللي تحته.
    groupSeparator: {
      height: 1,
      backgroundColor: theme.separator,
      marginTop: 12,
      marginBottom: 4,
    },

    skillDetails: {
      width: "100%",
      // stretch مش flex-start: الـflex-start كان بيزق اسم المهارة والبادج
      // لأقصى الشمال (التطبيق LTR)، بينما الوصف بيبان على اليمين لأنه طويل.
      // مع stretch الكل بياخد عرض الكارت والنصوص بتحاذي يمين.
      alignItems: "stretch",
      paddingHorizontal: 5,
      paddingVertical: 8,
      borderRadius: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
    },

    mainSkillImage: {
      width: 72,
      height: 72,

      borderWidth: BORDER.hairline,
      borderColor: theme.border,
    },

    skillName: {
      ...TYPOGRAPHY.h4,

      color: theme.textHighlight,

      marginTop: 1,
      textAlign: "right",
      writingDirection: "rtl",
    },

    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      // أول العناصر على اليمين (كان center فالبادج كان في النص/الشمال).
      justifyContent: "flex-start",

      gap: 6,

      marginTop: 8,
      marginBottom: 10,
    },

    tag: {
      backgroundColor: theme.badgeBackground,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,

      paddingHorizontal: 8,
      paddingVertical: 4,
    },

    tagText: {
      ...TYPOGRAPHY.badge,
      color: theme.textPrimary,
    },

    skillDescription: {
      ...TYPOGRAPHY.caption,

      width: "100%",
      color: theme.textSecondary,
      fontSize: 13,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 22,
    },
    videoButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 7,
      marginTop: 12,
      // زرار «فيديو المهارة» يفضل على الشمال وبعرض محتواه زي ما هو.
      alignSelf: "flex-start",
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.chip,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    videoButtonText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
    videoOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.88)",
      justifyContent: "center",
      padding: 16,
    },
    videoModal: {
      width: "100%",
      aspectRatio: 16 / 10,
      backgroundColor: theme.mediaBackdrop,
      borderRadius: RADIUS.card,
      overflow: "hidden",
    },
    videoPlayer: { flex: 1, backgroundColor: theme.mediaBackdrop },
    videoFallback: {
      position: "absolute",
      left: 12,
      right: 12,
      bottom: 12,
      alignItems: "center",
      gap: 8,
      backgroundColor: "rgba(0,0,0,0.8)",
      padding: 12,
      borderRadius: RADIUS.chip,
    },
    videoFallbackText: { ...TYPOGRAPHY.caption, color: theme.onImage },
    videoFallbackButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.primaryFill,
      borderWidth: 1,
      borderColor: theme.primary,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    videoFallbackButtonText: { ...TYPOGRAPHY.caption, color: theme.onPrimaryFill },
    videoFallbackHint: {
      ...TYPOGRAPHY.caption,
      color: theme.onImage,
      opacity: 0.7,
      fontSize: 10.5,
    },
    videoClose: {
      position: "absolute",
      zIndex: 2,
      right: 8,
      top: 8,
      width: 42,
      height: 42,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.inkPill,
      alignItems: "center",
      justifyContent: "center",
    },
  });
