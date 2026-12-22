import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
  Linking,
  ScrollView,
} from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { Ionicons } from "@expo/vector-icons";

import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import CollapsibleSection from "../shared/CollapsibleSection";
import ImageWithFallback from "../shared/ImageWithFallback";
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
}

export default function HeroSkillsSection({ skills }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  // فيديو المهارة بيتفتح في مشغل جوه التطبيق؛ من غير نت المشغل كان بيفضل فاضي.
  const isConnected = useNetworkStatus();
  const [selectedIndex, setSelectedIndex] = useState(0);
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
  // فالقصوى، والكامنة آخر واحدة على الشمال.
  const normalizedSkills = useMemo(() => {
    const rank = (skill: ReturnType<typeof getHeroSkills>[number]) => {
      if (skill.isPassive || skill.skillType === "passive") return 900;
      if (skill.isUlt || skill.skillType === "ultimate") return 800;
      return skill.skillIndex ?? 0;
    };
    // ١٢ بطل في الداتا عندهم نفس طقم المهارات مكرر (لي شين ١٥ بدل ٥)، فالصف
    // كان بيعرض «مهارة ١» مرتين و«مهارة ٢» مرتين. بنشيل التكرار برقم المهارة
    // ونفضّل النسخة الأغنى (اسم + فيديو) قبل الترتيب.
    const richness = (skill: ReturnType<typeof getHeroSkills>[number]) =>
      (skill.name ? 1 : 0) + (skill.skillVideo || skill.defaultSkillVideo ? 2 : 0);
    const unique = new Map<string, ReturnType<typeof getHeroSkills>[number]>();
    for (const skill of getHeroSkills(skills)) {
      const key = String(skill.skillIndex ?? skill.skillId ?? skill.id ?? unique.size);
      const existing = unique.get(key);
      if (!existing || richness(skill) > richness(existing)) unique.set(key, skill);
    }
    return Array.from(unique.values()).sort((a, b) => rank(a) - rank(b));
  }, [skills]);
  const tabsScrollRef = useRef<ScrollView>(null);
  const skillListKey = normalizedSkills
    .map(
      (skill, index) =>
        `${skill.id ?? ""}:${skill.skillId ?? ""}:${skill.skillIndex ?? index}:${skill.image_url ?? ""}`,
    )
    .join("|");

  useEffect(() => {
    setSelectedIndex(0);
    const frame = requestAnimationFrame(() => {
      // The row lays out right-to-left, so its start is the scroller's right end.
      tabsScrollRef.current?.scrollToEnd({ animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [skillListKey]);

  if (!normalizedSkills.length) {
    return null;
  }

  const safeIndex = Math.min(selectedIndex, normalizedSkills.length - 1);
  const selectedSkill = normalizedSkills[safeIndex];

  const getSkillLabel = (index: number) => {
    const skill = normalizedSkills[index];
    if (skill.isPassive || skill.skillType === "passive") return "\u0643\u0627\u0645\u0646\u0629";
    if (skill.isUlt || skill.skillType === "ultimate")
      return "\u0645\u0647\u0627\u0631\u0629 \u0642\u0635\u0648\u0649";
    return `\u0645\u0647\u0627\u0631\u0629 ${skill.skillIndex || index + 1}`;
  };

  return (
    <CollapsibleSection title="المهارات" defaultExpanded>
      <View style={styles.container}>
        {/* Skills Tabs */}

        <ScrollView
          ref={tabsScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabsScroll}
          contentContainerStyle={styles.tabsContainer}
        >
          {normalizedSkills.map((skill, index) => {
            const active = safeIndex === index;

            return (
              <TouchableOpacity
                key={`${skill.id}-${index}`}
                activeOpacity={0.9}
                style={[styles.skillTab, active && styles.skillTabActive]}
                onPress={() => setSelectedIndex(index)}
              >
                <ImageWithFallback
                  uri={skill.image_url || undefined}
                  // style={styles.skillTabImage}
                  style={[styles.skillTabImage, active && styles.skillTabImageActive]}
                  contentFit="cover"
                />

                <View style={[styles.skillBadge, active && styles.skillBadgeActive]}>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[styles.skillBadgeText, active && styles.skillBadgeTextActive]}
                  >
                    {decodeUnicodeEscapes(getSkillLabel(index), `مهارة ${index + 1}`)}
                  </Text>
                </View>

                {/* <Text
                  numberOfLines={1}
                  style={[
                    styles.skillTabName,
                    active && styles.skillTabNameActive,
                  ]}
                >
                  {skill.name?.ar}
                </Text> */}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.separator} />

        {/* Selected Skill */}

        <View style={styles.skillDetails}>
          {/* <ImageWithFallback
            uri={selectedSkill.image_url}
            style={styles.mainSkillImage}
            contentFit="cover"
          /> */}

          <Text style={styles.skillName}>
            {decodeUnicodeEscapes(selectedSkill.name?.ar, "مهارة")}
          </Text>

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
                      style: { width: "100%", height: "100%", backgroundColor: theme.mediaBackdrop },
                    }
                  : {
                      src: videoUri,
                      allow: "autoplay; fullscreen; picture-in-picture",
                      allowFullScreen: true,
                      onError: handleVideoError,
                      style: { width: "100%", height: "100%", border: 0, backgroundColor: theme.mediaBackdrop },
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
                <Text style={styles.videoFallbackText}>الفيديو ده مش متاح جوّه التطبيق.</Text>
                <TouchableOpacity
                  onPress={() => void Linking.openURL(videoUri)}
                  accessibilityRole="button"
                  style={styles.videoFallbackButton}
                >
                  <Ionicons name="open-outline" size={16} color={theme.onPrimaryFill} />
                  <Text style={styles.videoFallbackButtonText}>فتح الفيديو</Text>
                </TouchableOpacity>
                <Text style={styles.videoFallbackHint}>هيفتح برّه التطبيق في المتصفح</Text>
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

    tabsContainer: {
      flexDirection: "row-reverse",
      gap: 6,
      paddingHorizontal: 0,
      paddingVertical: 2,
    },

    tabsScroll: { width: "100%", flexGrow: 0, flexShrink: 1 },

    skillTab: {
      width: 64,
      flexShrink: 0,
      alignItems: "center",
      minWidth: 60,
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

      backgroundColor: "transparent",
      borderWidth: 0,

      paddingHorizontal: 6,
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
    videoFallbackHint: { ...TYPOGRAPHY.caption, color: theme.onImage, opacity: 0.7, fontSize: 10.5 },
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
