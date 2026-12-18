// src/screens/HeroDetailScreen.tsx (أو أي اسم لشاشتك)

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
} from "react-native";
import { useRoute, RouteProp, useNavigation } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import { RootStackParamList } from "../../navigation/types";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY, APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { getTierColor } from "../../theme/tierColors";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { Ionicons } from "@expo/vector-icons";
import useHasPermission from "../../hooks/useHasPermission";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import HeroStoryAndGuide from "../../components/heroes/HeroStoryAndGuide";
import HeroSkillsSection from "../../components/heroes/HeroSkillsSection";
import HeroComboSection from "../../components/heroes/HeroComboSection";
import HeroBuildsSection from "../../components/heroes/HeroBuildsSection";
import HeroPatchHistorySection from "../../components/heroes/HeroPatchHistorySection";
import HeroCountersSection from "../../components/heroes/HeroCountersSection";
import HeroVideosSection from "../../components/heroes/HeroVideosSection";
import VideoPlayerModal from "../../components/heroes/VideoPlayerModal";
import { GuideVideo } from "../../store/slices/heroesSlice";
import HeroAdvancedTipsSection from "../../components/heroes/HeroAdvancedTipsSection";
import HeroHeader from "../../components/heroes/HeroHeader";
import HeroSkinsSection from "../../components/heroes/HeroSkinsSection";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import { getHeroVideos, getHeroTextList, getLaneLabels, getRoleLabels, localizedText } from "../../components/heroes/heroData";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";

type HeroDetailRouteProp = RouteProp<RootStackParamList, "HeroDetail">;

function getYoutubeId(target: string): string | null {
  try {
    const url = new URL(target);
    if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || null;
    if (!url.hostname.endsWith("youtube.com")) return null;
    return url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1] || null;
  } catch {
    return null;
  }
}

export default function HeroDetailScreen() {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<HeroDetailRouteProp>();
  const navigation = useNavigation<any>();
  const canEditHero = useHasPermission("heroes.edit");
  const dispatch = useDispatch<AppDispatch>();
  const insets = useSafeAreaInsets();
  const { heroId } = route.params;
  const scrollY = useSharedValue(0);
  const { data: allHeroes, status: heroesStatus, error: heroesError } = useSelector((state: RootState) => state.heroes);
  const hero = allHeroes.find((h) => String(h.id) === String(heroId));
  const roleLabels = hero ? getRoleLabels(hero.role) : [];
  const laneLabels = hero ? getLaneLabels(hero.lane) : [];
  const guideVideos = hero ? getHeroVideos(hero.guideVideos) : [];
  const fetchedHeroIds = useRef(new Set<string>());

  useEffect(() => {
    if (!hero && heroesStatus !== "loading" && !fetchedHeroIds.current.has(String(heroId))) {
      fetchedHeroIds.current.add(String(heroId));
      void dispatch(fetchHeroes(null));
    }
  }, [dispatch, hero, heroesStatus, heroId]);

  const [videoModal, setVideoModal] = useState<{
    visible: boolean;
    video: { videoId?: string; url?: string; title: string; channelName: string; subtitle?: string; isHeroStoryVideo?: boolean } | null;
  }>({ visible: false, video: null });
  const [hiddenStoryVideoHeroId, setHiddenStoryVideoHeroId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "playstyle" | "matchups">("overview");

  const handleVideoPress = (videoId: string) => {
    const videoItem = guideVideos.find((v) => v.youtubeId === videoId);
    if (!videoItem) return;
    setVideoModal({
      visible: true,
      video: {
        videoId: videoItem.youtubeId || videoId,
        title: localizedText(videoItem.title, "شرح"),
        channelName: videoItem.channelName || "غير معروف",
      },
    });
  };
  const handleStoryVideoPress = (target: string | null, title: string, subtitle: string) => {
    const trimmedTarget = target?.trim().startsWith("//") ? `https:${target.trim()}` : target?.trim() || "";
    const isMediaPath = trimmedTarget.startsWith("/") || /\.(?:mp4|m4v|mov|webm|m3u8)(?:[?#]|$)/i.test(trimmedTarget);
    const isUrl = /^https?:\/\//i.test(trimmedTarget);
    const videoId = isUrl ? getYoutubeId(trimmedTarget) : isMediaPath ? null : trimmedTarget.trim();
    setVideoModal({
      visible: true,
      video: {
        ...(videoId ? { videoId } : isUrl || isMediaPath ? { url: trimmedTarget } : { videoId: trimmedTarget }),
        title: title || "فيديو البطل",
        channelName: subtitle || "فيديو البطل",
        subtitle: subtitle || undefined,
        isHeroStoryVideo: true,
      },
    });
  };

  const animatedHeaderStyle = useAnimatedStyle(() => {
    const opacity = interpolate(scrollY.value, [70, 140], [0, 1], Extrapolation.CLAMP);
    const translateY = interpolate(scrollY.value, [120, 180], [-20, 0], Extrapolation.CLAMP);
    return { opacity, transform: [{ translateY }] };
  });

  const headerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [40, 80], [1, 0], Extrapolation.CLAMP),
  }));

  if (!hero) {
    return (
      <ScreenContainer>
        {heroesStatus === "idle" || heroesStatus === "loading" ? (
          <SkeletonPlaceholder variant="detail" />
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyMessage}>
              {heroesError ? "تعذر تحميل بيانات البطل." : "لم يتم العثور على هذا البطل."}
            </Text>
            {heroesError && <Text style={styles.emptyMessage}>{heroesError}</Text>}
            <TouchableOpacity style={styles.emptyButton} onPress={() => void dispatch(fetchHeroes(null))}>
              <Text style={styles.emptyButtonText}>إعادة المحاولة</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.emptyButton} onPress={() => navigation.goBack()}>
              <Text style={styles.emptyButtonText}>العودة</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      withImage
      withOverlay={false}
      blurRadius={0}
      edges={["left", "right", "bottom"]}
    >
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={hero.full_image_url || hero.image_url ? "light-content" : mode === "dark" ? "light-content" : "dark-content"}
      />
      <Animated.View
        style={[
          styles.header,
          {
            top: insets.top + 4,
          },
          headerAnimatedStyle,
        ]}
      >
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons
            name="chevron-forward-outline"
            size={28}
            color={theme.primary}
          />
        </TouchableOpacity>
      </Animated.View>

      <Animated.View style={[styles.collapsedHeader, animatedHeaderStyle]}>
        <View style={styles.collapsedContent}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons
              name="chevron-forward-outline"
              size={24}
              color={theme.primary}
            />
          </TouchableOpacity>

          <ImageWithFallback uri={hero.image_url} style={styles.collapsedAvatar} contentFit="cover" />
          <View style={styles.collapsedCenter}>
            <View style={styles.collapsedTitleRow}>
              <Text numberOfLines={1} style={styles.collapsedName}>
                {localizedText(hero.name, "بطل")}
              </Text>
              <View
                style={[
                  styles.tierMini,
                  {
                    borderColor: getTierColor(hero.tier, theme),
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tierMiniText,
                    {
                      color: getTierColor(hero.tier, theme),
                    },
                  ]}
                >
                  {hero.tier}
                </Text>
              </View>
            </View>
          </View>

        </View>
      </Animated.View>

      <Animated.ScrollView
        onScroll={(event) => {
          scrollY.value = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* البطل هو المكان الوحيد اللي فيه تعديل inline: الزرار بيظهر لصاحب
            heroes.edit ويفتح محرر محتوى نفس البطل على طول. */}
        {canEditHero ? (
          <TouchableOpacity
            onPress={() => navigation.navigate("AdminHeroContent", { heroId: String(heroId) })}
            accessibilityRole="button"
            accessibilityLabel="تعديل محتوى البطل"
            style={{
              flexDirection: "row-reverse",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              alignSelf: "flex-end",
              minHeight: 36,
              paddingHorizontal: 14,
              marginTop: 58,
              marginBottom: 10,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: theme.goldBorder,
              backgroundColor: theme.surface,
            }}
          >
            <Ionicons name="create-outline" size={15} color={theme.primary} />
            <Text style={{ fontFamily: APP_FONT.semibold, fontSize: TYPE.label, color: theme.primary, writingDirection: "rtl" }}>
              تعديل محتوى البطل
            </Text>
          </TouchableOpacity>
        ) : null}
        <HeroHeader hero={hero} />

        <View style={styles.sectionsContainer}>
          <View style={styles.tabs} accessibilityRole="tablist">
            {([
              ["overview", "نظرة عامة", "grid-outline"],
              ["playstyle", "أسلوب اللعب", "flash-outline"],
              ["matchups", "المواجهات", "git-branch-outline"],
            ] as const).map(([key, label, icon]) => {
              const selected = activeTab === key;
              return <TouchableOpacity key={key} activeOpacity={0.7} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => setActiveTab(key)} style={[styles.tab, selected && styles.tabSelected]}>
                <Ionicons name={icon} size={16} color={selected ? theme.primary : theme.textSecondary} />
                <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>{label}</Text>
              </TouchableOpacity>;
            })}
          </View>

          {activeTab === "overview" && <>
            <HeroSkinsSection hero={hero} />
            <HeroSkillsSection skills={hero.skills} />
            <HeroComboSection hero={hero} />
            <HeroBuildsSection builds={hero.builds} recommendedArcana={hero.recommended_arcana} />
            <HeroPatchHistorySection history={hero.patch_history} />
          </>}

          {activeTab === "playstyle" && <>
            <HeroStoryAndGuide hero={hero} hideStoryVideo={hiddenStoryVideoHeroId === String(hero.id)} onPlayVideo={handleStoryVideoPress} />
            <HeroAdvancedTipsSection
              playstyleTips={hero.playstyle_tips || hero.playstyleGuide || undefined}
              powerSpikes={hero.power_spikes || undefined}
              commonMistakes={hero.common_mistakes || undefined}
            />
            <HeroVideosSection videos={guideVideos} onPlayVideo={handleVideoPress} />
          </>}

          {activeTab === "matchups" && <>
            <HeroAdvancedTipsSection pickWhen={hero.pick_when || undefined} avoidWhen={hero.avoid_when || undefined} />
            <HeroTextGroup title="نقاط القوة" items={hero.strengths} styles={styles} />
            <HeroTextGroup title="نقاط الضعف" items={hero.weaknesses} styles={styles} />
            <HeroCountersSection
              goodAgainst={hero.goodAgainstHeroIds}
              weakAgainst={hero.weakAgainstHeroIds}
              partnerHeroIds={hero.partnerHeroIds}
              allHeroes={allHeroes}
            />
          </>}
        </View>
      </Animated.ScrollView>

      <VideoPlayerModal
        visible={videoModal.visible}
        onClose={() => setVideoModal({ visible: false, video: null })}
        onPlaybackError={() => {
          if (videoModal.video?.isHeroStoryVideo) {
            setHiddenStoryVideoHeroId(String(heroId));
            setVideoModal({ visible: false, video: null });
          }
        }}
        video={videoModal.video}
      />
    </ScreenContainer>
  );
}

function HeroTextGroup({ title, items, styles }: { title: string; items: unknown; styles: ReturnType<typeof createStyles> }) {
  const lines = getHeroTextList(items);
  if (!lines.length) return null;
  return <View style={styles.heroTextGroup}>
    <Text style={styles.heroTextGroupTitle}>{title}</Text>
    {lines.map((line, index) => <Text key={`${index}-${line}`} style={styles.heroTextGroupLine}>{`• ${line}`}</Text>)}
  </View>;
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    emptyState: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: SPACING.sm },
    emptyMessage: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "center" },
    emptyButton: { minWidth: 140, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.lg, borderRadius: RADIUS.sm, backgroundColor: theme.primaryFill, alignItems: "center" },
    emptyButtonText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },

    header: {
      position: "absolute",

      top: 0,
      left: 0,
      right: 0,

      zIndex: 1000,

      flexDirection: "row-reverse",

      justifyContent: "space-between",

      paddingHorizontal: SPACING.sm,
    },

    iconButton: {
      width: 42,
      height: 42,

      borderRadius: RADIUS.pill,

      backgroundColor: theme.inkPill,

      justifyContent: "center",
      alignItems: "center",

      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },

    scrollContent: {
      paddingBottom: SPACING.lg,
    },

    collapsedHeader: {
      position: "absolute",

      top: 0,
      left: 0,
      right: 0,

      zIndex: 999,

      paddingTop: 36,

      paddingHorizontal: SPACING.lg,
      paddingBottom: 8,

      backgroundColor: theme.navbar,

      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    collapsedAvatar: { width: 38, height: 38, borderRadius: RADIUS.pill, borderWidth: BORDER.hairline, borderColor: theme.border },
    collapsedBadges: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 5, marginTop: 4 },
    collapsedBadge: { backgroundColor: theme.surfaceElevated, borderWidth: BORDER.hairline, borderColor: theme.border, borderRadius: RADIUS.pill, paddingHorizontal: 8, paddingVertical: 2 },
    collapsedBadgeText: { ...TYPOGRAPHY.caption, color: theme.textSecondary, fontSize: 11 },
    collapsedContent: {
      flexDirection: "row",
      alignItems: "center",
    },

    collapsedCenter: {
      flex: 1,
      marginHorizontal: 10,
    },

    collapsedTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: SPACING.sm,
    },

    collapsedName: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
    },

    collapsedRole: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      marginTop: 2,
    },

    tierMini: {
      minWidth: 34,
      height: 28,

      paddingHorizontal: SPACING.sm,

      borderRadius: RADIUS.sm,

      borderWidth: BORDER.control,

      justifyContent: "center",
      alignItems: "center",
    },

    tierMiniText: {
      ...TYPOGRAPHY.bigCaption,
    },
    sectionsContainer: {
      paddingHorizontal: 10,
      paddingBottom: 20,
    },
    tabs: {
      flexDirection: "row-reverse",
      padding: 0,
      marginTop: 4,
      marginBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
      gap: SPACING.sm,
    },
    tab: {
      minHeight: 36,
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.xs,
      paddingHorizontal: 3,
      borderRadius: 0,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },
    tabSelected: {
      borderBottomColor: theme.primary,
    },
    tabLabel: { ...TYPOGRAPHY.chip, color: theme.textSecondary, textAlign: "center" },
    tabLabelSelected: { color: theme.textHighlight },
    heroTextGroup: { backgroundColor: theme.surface, borderColor: theme.goldHairline, borderWidth: BORDER.hairline, borderRadius: RADIUS.lg, padding: 14, marginBottom: SPACING.md },
    heroTextGroupTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right", marginBottom: SPACING.sm },
    heroTextGroupLine: { ...TYPOGRAPHY.caption, color: theme.textSecondary, fontSize: 11, textAlign: "right", writingDirection: "rtl", lineHeight: 20, marginTop: 3 },
  });
