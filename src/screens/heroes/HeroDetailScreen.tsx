// src/screens/HeroDetailScreen.tsx (أو أي اسم لشاشتك)

import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useRoute, RouteProp, useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { RootStackParamList } from "../../navigation/types";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// استيراد المكونات المفصولة
import HeroStoryAndGuide from "../../components/heroes/HeroStoryAndGuide";
import HeroSkillsSection from "../../components/heroes/HeroSkillsSection";
import HeroComboSection from "../../components/heroes/HeroComboSection";
import HeroBuildsSection from "../../components/heroes/HeroBuildsSection";
import HeroCountersSection from "../../components/heroes/HeroCountersSection";
import HeroVideosSection from "../../components/heroes/HeroVideosSection";
import FavoriteButton from "../../components/heroes/FavoriteButton";
import VideoPlayerModal from "../../components/heroes/VideoPlayerModal"; // ✨ ١. استيراد المودال الجديد من المسار الصحيح
import { GuideVideo } from "../../store/slices/heroesSlice"; // ✨ ٢. استيراد نوع الفيديو
import HeroAdvancedTipsSection from "../../components/heroes/HeroAdvancedTipsSection";
import HeroHeader from "../../components/heroes/HeroHeader";
import { getHeroVideos, getLaneLabels, getRoleLabels, localizedText } from "../../components/heroes/heroData";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";

type HeroDetailRouteProp = RouteProp<RootStackParamList, "HeroDetail">;
const getTierColor = (tier: string | null | undefined, theme: ThemeColors): string => {
  switch (tier) {
    case "S":
      return "#D4A84F";

    case "A":
      return "#6DBB4F";

    case "B":
      return "#E38B3D";

    case "C":
      return "#8B8B8B";

    default:
      return theme.textMuted;
  }
};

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
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<HeroDetailRouteProp>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { heroId } = route.params;
  const scrollY = useSharedValue(0);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const hero = allHeroes.find((h) => String(h.id) === String(heroId));
  const roleLabels = hero ? getRoleLabels(hero.role) : [];
  const laneLabels = hero ? getLaneLabels(hero.lane) : [];
  const guideVideos = hero ? getHeroVideos(hero.guideVideos) : [];

  // حالة المودال الجديد
  const [videoModal, setVideoModal] = useState<{
    visible: boolean;
    video: { videoId?: string; url?: string; title: string; channelName: string; subtitle?: string; isHeroStoryVideo?: boolean } | null;
  }>({ visible: false, video: null });
  const [hiddenStoryVideoHeroId, setHiddenStoryVideoHeroId] = useState<string | null>(null);

  // ✨ ٣. تعريف الدالة بالاسم والنوع الصحيحين
  // ✨✨✨ هذا هو الجزء الذي تم تعديله بالكامل ✨✨✨
  const handleVideoPress = (videoId: string) => {
    // 1. ابحث عن الفيديو الكامل باستخدام الـ ID الذي وصل
    const videoItem = guideVideos.find((v) => v.youtubeId === videoId);

    // 2. إذا لم يتم العثور عليه، لا تفعل شيئًا
    if (!videoItem) return;

    // 3. الآن، قم بفتح المودال بالبيانات الكاملة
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
    const videoId = isUrl ? getYoutubeId(trimmedTarget) : isMediaPath ? null : trimmedTarget;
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
  // --- نهاية الجزء المعدل ---

  if (!hero) {
    return (
      <ScreenContainer>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </ScreenContainer>
    );
  }

  const animatedHeaderStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      scrollY.value,
      [70, 140],
      [0, 1],
      Extrapolation.CLAMP,
    );

    const translateY = interpolate(
      scrollY.value,
      [120, 180],
      [-20, 0],
      Extrapolation.CLAMP,
    );

    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const headerAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      scrollY.value,
      [40, 80],
      [1, 0],
      Extrapolation.CLAMP,
    );

    return {
      opacity,
    };
  });

  return (
    <ScreenContainer
      withImage
      // backgroundImageUri={hero.full_image_url}
      withOverlay={false}
      blurRadius={0}
      edges={["left", "right", "bottom"]}
    >
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />
      {/* باقي الواجهة العلوية كما هي */}
      {/* <View style={[styles.header, { top: insets.top + 4 }]}> */}
      <Animated.View
        style={[
          styles.header,
          {
            top: insets.top + 4,
          },
          headerAnimatedStyle,
        ]}
      >
        <FavoriteButton hero={hero} />
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons
            name="chevron-forward-outline"
            size={28}
            color={theme.accent}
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
              color={theme.accent}
            />
          </TouchableOpacity>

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

            <Text numberOfLines={1} style={styles.collapsedRole}>
              {[...roleLabels, ...laneLabels].map((label) => localizedText(label)).filter(Boolean).join(" • ")}
            </Text>
          </View>

          <FavoriteButton hero={hero} />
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
        <HeroHeader hero={hero} />

        <View style={styles.sectionsContainer}>
          <HeroStoryAndGuide hero={hero} hideStoryVideo={hiddenStoryVideoHeroId === String(hero.id)} onPlayVideo={handleStoryVideoPress} />
          <HeroSkillsSection skills={hero.skills} />
          <HeroComboSection hero={hero} />
          <HeroBuildsSection builds={hero.builds} recommendedArcana={hero.recommended_arcana} />
          <HeroCountersSection
            goodAgainst={hero.goodAgainstHeroIds}
            weakAgainst={hero.weakAgainstHeroIds}
            partnerHeroIds={hero.partnerHeroIds}
            allHeroes={allHeroes}
          />
          <HeroAdvancedTipsSection
            playstyleTips={hero.playstyle_tips || undefined}
            pickWhen={hero.pick_when || undefined}
            avoidWhen={hero.avoid_when || undefined}
            powerSpikes={hero.power_spikes || undefined}
            commonMistakes={hero.common_mistakes || undefined}
          />
          <HeroVideosSection
            videos={guideVideos}
            // ✨ ٤. استخدام اسم الدالة الصحيح هنا
            onPlayVideo={handleVideoPress}
          />
        </View>
      </Animated.ScrollView>

      {/* ✨ ٥. استدعاء المودال الجديد */}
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

// الستايلات كما هي بدون أي تغيير
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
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

      paddingHorizontal: 8,
    },

    iconButton: {
      width: 42,
      height: 42,

      borderRadius: 21,

      backgroundColor: "rgba(0,0,0,0.45)",

      justifyContent: "center",
      alignItems: "center",

      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.08)",
    },

    scrollContent: {
      paddingBottom: 30,
    },

    collapsedHeader: {
      position: "absolute",

      top: 0,
      left: 0,
      right: 0,

      zIndex: 999,

      paddingTop: 40,

      paddingHorizontal: 16,
      paddingBottom: 15,

      backgroundColor: "rgba(15,15,15,0.92)",

      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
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
      gap: 8,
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

      paddingHorizontal: 8,

      borderRadius: 8,

      borderWidth: 1.5,

      justifyContent: "center",
      alignItems: "center",
    },

    tierMiniText: {
      ...TYPOGRAPHY.bigCaption,
      // fontWeight: "700",
    },
    titleCard: {
      minHeight: 165,

      paddingTop: 65,

      paddingHorizontal: 20,

      paddingBottom: 12,

      justifyContent: "flex-start",
    },

    topRow: {
      flexDirection: "row",

      justifyContent: "space-between",

      alignItems: "flex-end",
    },

    heroInfoContainer: {
      flex: 1,

      paddingLeft: 12,
    },

    heroMetaContainer: {
      alignItems: "center",
      flexDirection: "column-reverse",
      minWidth: 70,
    },

    heroName: {
      ...TYPOGRAPHY.h1,

      fontSize: 30,

      color: "#FFF",

      // textAlign: "right",

      textShadowColor: "rgba(0,0,0,0.85)",
      textShadowOffset: {
        width: 0,
        height: 2,
      },
      textShadowRadius: 8,
    },

    heroTitle: {
      ...TYPOGRAPHY.caption,

      color: theme.accent,

      marginTop: 2,

      opacity: 0.95,
    },

    difficultyContainer: {
      flexDirection: "row-reverse",

      alignItems: "flex-start",

      backgroundColor: "rgba(0,0,0,0.45)",

      paddingHorizontal: 8,
      paddingVertical: 4,

      borderRadius: 20,
    },

    difficultyLabel: {
      ...TYPOGRAPHY.badge,

      color: "#FFFFFF",

      marginBottom: 4,
    },

    heroRoleLaneContainer: {
      alignSelf: "center",

      flexDirection: "row-reverse",

      alignItems: "center",

      marginTop: 10,

      backgroundColor: "rgba(0,0,0,0.35)",

      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.12)",

      paddingHorizontal: 12,
      paddingVertical: 5,

      borderRadius: 999,
    },

    heroRoleLane: {
      ...TYPOGRAPHY.caption,

      color: "#FFFFFF",
    },

    heroRoleLaneSeparator: {
      color: theme.accent,

      marginHorizontal: 6,
    },

    tagsContainer: {
      flexDirection: "row-reverse",

      flexWrap: "wrap",

      alignSelf: "flex-end",

      marginTop: 8,

      gap: 6,
    },

    tagChip: {
      backgroundColor: "rgba(0,0,0,0.35)",

      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.12)",

      paddingHorizontal: 8,
      paddingVertical: 3,

      borderRadius: 999,
    },

    tagText: {
      ...TYPOGRAPHY.badge,

      color: "#FFFFFF",
    },
    topFade: {
      height: 50,
      marginTop: -50,
    },
    // difficultyLabel: {
    //   ...TYPOGRAPHY.caption,

    //   color: theme.textSecondary,

    //   marginRight: 4,
    // },
    // difficultyContainer: {
    //   flexDirection: "row-reverse",

    //   alignItems: "center",

    //   justifyContent: "center",

    //   gap: 2,

    //   marginTop: 6,

    //   paddingHorizontal: 8,
    //   paddingVertical: 3,

    //   borderRadius: 999,

    //   backgroundColor: "rgba(0,0,0,0.35)",

    //   borderWidth: 1,
    //   borderColor: "rgba(255,255,255,0.08)",
    // },

    sectionsContainer: {
      paddingHorizontal: 10,
      paddingBottom: 20,
    },
  });
