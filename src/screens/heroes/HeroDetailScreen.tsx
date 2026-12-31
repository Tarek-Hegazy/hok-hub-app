// src/screens/HeroDetailScreen.tsx (أو أي اسم لشاشتك)

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import type { LayoutChangeEvent } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useRoute, RouteProp, useNavigation } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes, fetchHeroDetail } from "../../store/slices/heroesSlice";
import { fetchMatchupHeroes } from "../../lib/heroMatchups";
import type { Hero } from "../../store/slices/heroesSlice";
import { isHeroDetailStale } from "../../lib/heroDetailFreshness";
import { RootStackParamList } from "../../navigation/types";
import { useTheme } from "../../context/ThemeContext";
import useUiStrings from "../../hooks/useUiStrings";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { getTierColor } from "../../theme/tierColors";
import ScreenContainer from "../../components/shared/ScreenContainer";
import NoInternetState from "../../components/shared/NoInternetState";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import HeroStoryAndGuide from "../../components/heroes/HeroStoryAndGuide";
import HeroSkillsSection from "../../components/heroes/HeroSkillsSection";
import HeroComboSection from "../../components/heroes/HeroComboSection";
import HeroBuildsSection from "../../components/heroes/HeroBuildsSection";
import HeroPatchHistorySection from "../../components/heroes/HeroPatchHistorySection";
import HeroCountersSection from "../../components/heroes/HeroCountersSection";
import HeroVideosSection from "../../components/heroes/HeroVideosSection";
import VideoPlayerModal from "../../components/heroes/VideoPlayerModal";
import HeroAdvancedTipsSection from "../../components/heroes/HeroAdvancedTipsSection";
import HeroHeader from "../../components/heroes/HeroHeader";
import HeroSkinsSection from "../../components/heroes/HeroSkinsSection";
import HeroStatsSection from "../../components/heroes/HeroStatsSection";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import Toast from "react-native-toast-message";
import SharePosterModal from "../../share/SharePosterModal";
import { captureView } from "../../share/capture";
import { setShareExpanded, wait } from "../../share/shareMode";
import type { ShareCapture, SharePosterData } from "../../share/types";
import { SHARE_POSTER_ENABLED, showShareComingSoon } from "../../share/shareComingSoon";
import { heroLane, heroRole } from "../../lib/heroMatchups";
import { getHeroBuilds, getHeroVideos, localizedText } from "../../components/heroes/heroData";
import { supabase } from "../../lib/supabaseClient";
import type { HeroBuild } from "../../store/slices/heroesSlice";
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
    return (
      url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1] || null
    );
  } catch {
    return null;
  }
}

const HERO_STRINGS: Record<string, string> = {
  "hero.tab.overview": "نظرة عامة",
  "hero.tab.gameplay": "أسلوب اللعب",
  "hero.tab.matchups": "المواجهات",
};

/** التابات اللي بتتصوّر في البوستر، بترتيبها. */
const HERO_SHARE_TABS: Array<["overview" | "playstyle" | "matchups", string]> = [
  ["overview", "نظرة عامة"],
  ["playstyle", "أسلوب اللعب"],
  ["matchups", "المواجهات"],
];

export default function HeroDetailScreen() {
  const { theme, mode } = useTheme();
  // سهم الرجوع فوق صورة البطل: نفس الذهبي اللي في الدارك بالظبط (المرجع اللي
  // طارق بعته). في اللايت primary الغامق (#815820) كان بيغرق على الدايرة
  // الداكنة، فبنستخدم نفس ذهبي الدارك #E7C27A والخلفية زي ما هي.
  const styles = useMemo(() => createStyles(theme), [theme]);
  const heroStrings = useUiStrings(HERO_STRINGS);
  const route = useRoute<HeroDetailRouteProp>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch<AppDispatch>();
  const insets = useSafeAreaInsets();
  const { heroId } = route.params;
  const scrollY = useSharedValue(0);
  const {
    data: allHeroes,
    status: heroesStatus,
    error: heroesError,
  } = useSelector((state: RootState) => state.heroes);
  // القايمة بقت خفيفة (بدون skills/builds/hero_story…) فالتفاصيل الكاملة
  // بتتجاب من `details` لما الشاشة تفتح.
  const detail = useSelector((state: RootState) => state.heroes.details[String(heroId)]);
  const detailStatus = useSelector((state: RootState) => state.heroes.detailStatus[String(heroId)]);
  const hero = detail ?? allHeroes.find((h) => String(h.id) === String(heroId));
  // بيلدات مسحوبة من المصادر (hokstats / hub-game). لو مفيش، الشاشة بترجع
  // لبيلدات المحتوى التحريري اللي في heroes.builds.
  const [pulledBuilds, setPulledBuilds] = useState<HeroBuild[] | null>(null);

  useEffect(() => {
    const heroIdValue = hero?.id ? String(hero.id) : "";
    if (!heroIdValue) {
      setPulledBuilds(null);
      return;
    }
    let cancelled = false;
    supabase
      .from("hero_builds")
      .select("id,source,label_ar,label_en,item_ids,arcana,spell_id,position")
      .eq("hero_id", heroIdValue)
      .eq("is_visible", true)
      .order("source", { ascending: true })
      .order("position", { ascending: true })
      .then(({ data }: { data: any[] | null }) => {
        if (cancelled) return;
        setPulledBuilds(
          (data || []).map((row) => ({
            name: { ar: row.label_ar || "", en: row.label_en || "" },
            source: { ar: row.source || "", en: row.source || "" },
            itemIds: row.item_ids || [],
            spellId: row.spell_id || null,
            arcanas: (row.arcana || []).map((a: any) => ({ arcanaId: a.id, count: a.count })),
          })),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [hero?.id]);
  const guideVideos = hero ? getHeroVideos(hero.guideVideos) : [];
  const fetchedHeroIds = useRef(new Set<string>());
  const isConnected = useNetworkStatus();

  useEffect(() => {
    if (!hero && heroesStatus !== "loading" && !fetchedHeroIds.current.has(String(heroId))) {
      fetchedHeroIds.current.add(String(heroId));
      // البطل ممكن يكون نازل على السيرفر والقايمة المحلية قديمة (نسخة
      // الداتاسيت ما اتغيرتش)، فبنجيبه بالمعرّف مباشرة بدل ما الصفحة تفضل
      // فاضية — ده اللي كان بيحصل مع ضغط إشعار «بطل جديد».
      void dispatch(fetchHeroDetail(String(heroId)));
      void dispatch(fetchHeroes(null));
    }
  }, [dispatch, hero, heroesStatus, heroId]);

  // التفاصيل الكاملة بتتجاب من السيرفر. الكاش المحلي بيتعرض فورًا، وبعدين
  // بنجيب نسخة السيرفر.
  //
  // تنبيه: `hero` فوق ممكن يكون هو نفسه `detail` (detail ?? القايمة)، فمقارنة
  // `detail` بـ`hero` كانت بتطلع «مطابقة» دايمًا والطلب ماكانش بيتعمل أصلاً.
  // عشان كده بنقارن بصف القايمة تحديدًا، وأي نسخة من غير بصمة بتتعامل كقديمة.
  const listHero = allHeroes.find((item) => String(item.id) === String(heroId));
  const detailIsStale = isHeroDetailStale(detail, listHero);
  // آخر مرة جرّبنا نجيب فيها التفاصيل (لكل بطل) — عشان كل فتحة صفحة تجيب
  // نسخة جديدة من غير ما تكرر الطلبات في نفس الدقيقة.
  const detailFetchRef = useRef<Record<string, number>>({});
  useEffect(() => {
    if (detailStatus === "loading") return;
    const key = String(heroId);
    const last = detailFetchRef.current[key] ?? 0;
    // نسخة قديمة أو مفيش نسخة: بنجيب على طول. نسخة مطابقة: بنجيب برضه لو
    // عدّى أكتر من دقيقة على آخر محاولة في نفس الجلسة.
    if (!detailIsStale && Date.now() - last < 60_000) return;
    detailFetchRef.current[key] = Date.now();
    void dispatch(fetchHeroDetail(key));
  }, [detailIsStale, detailStatus, dispatch, heroId]);

  useEffect(() => {
    let alive = true;
    void fetchMatchupHeroes().then((list) => {
      if (alive && list.length > 0) setMatchupHeroes(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const [videoModal, setVideoModal] = useState<{
    visible: boolean;
    video: {
      videoId?: string;
      url?: string;
      title: string;
      channelName: string;
      subtitle?: string;
      isHeroStoryVideo?: boolean;
    } | null;
  }>({ visible: false, video: null });
  const [hiddenStoryVideoHeroId, setHiddenStoryVideoHeroId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "playstyle" | "matchups">("overview");
  // الهيدر المتحرك (اللي بيختفي مع السكرول) بيفضل موجود في الشجرة بشفافية ٠،
  // وكان بيسحب اللمسة من زرار الرجوع اللي بيظهر بعد السكرول — فالزرار كان
  // بيبان ومش بيعمل حاجة. بنقفل اللمس على الطبقة المخفية، والعكس بالعكس.
  const [headerCollapsed, setHeaderCollapsed] = useState(false);

  // ==== مشاركة البوستر ====
  const windowSize = useWindowDimensions();
  const contentRef = useRef<View>(null);
  const contentSizeRef = useRef({ width: 0, height: 0 });
  // ارتفاع كارت البطل في أول الشاشة — بيتشال من كابتشر التابات التانية عشان
  // البوستر مايبقاش فيه نفس الكارت ٣ مرات.
  const heroHeaderHeightRef = useRef(0);
  // أقسام بتتحوّل لكروت في البوستر (المهارات، بناء المعدات، النصائح، المواجهة).
  const skillsRef = useRef<View>(null);
  const buildsRef = useRef<View>(null);
  const tipsRef = useRef<View>(null);
  const countersRef = useRef<View>(null);
  const [posterData, setPosterData] = useState<SharePosterData | null>(null);
  const [preparingShare, setPreparingShare] = useState(false);

  const handleContentLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    contentSizeRef.current = { width, height };
  };

  // قايمة المواجهات الكاملة: نفس الدالة اللي شاشة «كونتر الهيرو» بتستخدمها،
  // عشان القايمتين والأرقام يبقوا متطابقين (قايمة المتجر ممكن تكون ناقصة
  // أو من غير أعمدة المواجهات).
  const [matchupHeroes, setMatchupHeroes] = useState<Hero[] | null>(null);

  const handleSharePress = async () => {
    // الشير متوقف مؤقتًا (طلب طارق ٣١ ديسمبر): قبل كده كان بيدخل في كابتشر
    // ٥ تابات، والشاشة تفضل على أوفرلاي التجهيز وتطلع بيضا فاضية.
    if (!SHARE_POSTER_ENABLED) {
      showShareComingSoon();
      return;
    }
    if (preparingShare || !hero) return;
    setPreparingShare(true);
    const previousTab = activeTab;
    const shots: ShareCapture[] = [];
    const indexByTab: Record<string, number> = {};
    const metrics: Record<string, { top: number; height: number }> = {};
    // قياس قسم بالنسبة لصندوق المحتوى (عشان نعرف مكانه جوه الصورة).
    const measure = (ref: React.RefObject<View | null>, key: string) =>
      new Promise<void>((resolve) => {
        const node = ref.current;
        const root = contentRef.current;
        if (!node || !root) return resolve();
        try {
          node.measureLayout(
            root as never,
            (_x: number, y: number, _w: number, height: number) => {
              metrics[key] = { top: Math.round(y), height: Math.round(height) };
              resolve();
            },
            () => resolve(),
          );
        } catch {
          resolve();
        }
      });
    try {
      // كل الأكورديونات تفتح قبل أي كابتشر.
      setShareExpanded(true);
      for (const [key, label] of HERO_SHARE_TABS) {
        setActiveTab(key);
        await wait(450);
        const size = contentSizeRef.current;
        try {
          // بنبعت المقاس اللي عندنا ولو صفر: الكابتشر بيقيس الـnode بنفسه لو
          // onLayout ماجاش (كان بيطلع صفر على الويب فيفشل البوستر كله).
          const image = await captureView(contentRef, size.width, size.height, 2);
          indexByTab[key] = shots.length;
          // قياس الأقسام اللي في التاب ده بعد ما الليّاوت استقر.
          if (key === "overview") {
            await Promise.all([measure(skillsRef, "skills"), measure(buildsRef, "builds")]);
          }
          if (key === "playstyle") await measure(tipsRef, "tips");
          if (key === "matchups") await measure(countersRef, "counters");
          const isFirstTab = key === HERO_SHARE_TABS[0][0];
          shots.push({
            ...image,
            label,
            // كارت البطل في أول كل تاب: بنشيله من التابات التانية (نفس الشاشة
            // مكررة في البوستر = مساحة ضايعة).
            skipTop: isFirstTab ? 0 : heroHeaderHeightRef.current,
            logicalHeight:
              size.height || image.height / (image.width / (size.width || windowSize.width)),
          });
        } catch {
          // تاب واحد فشل مايوقفش البوستر كله — بنكمّل بالباقي.
        }
      }
    } catch {
      Toast.show({ type: "error", text1: "تعذر تجهيز البوستر", text2: "جرّب تاني بعد لحظة." });
    } finally {
      setShareExpanded(false);
      setActiveTab(previousTab);
      setPreparingShare(false);
    }
    // ٥ كروت بس: كارت البطل، المهارات، بناء المعدات، المواجهة، النصائح.
    // الباقي بيتساب للتطبيق — البوستر إعلان مش تفريغ للشاشة.
    const buildCards = () => {
      const viewport = windowSize.height;
      const cards: Array<{ captureIndex: number; offset: number; height: number }> = [];
      const add = (tab: string, offset: number, height: number) => {
        const captureIndex = indexByTab[tab];
        if (captureIndex === undefined) return;
        // سقف الكارت سكرينين: القسم الطويل (المواجهة) بيتكمّل بدل ما يتقطع.
        const h = Math.min(viewport * 2, Math.max(120, Math.round(height)));
        cards.push({ captureIndex, offset: Math.max(0, Math.round(offset)), height: h });
      };
      add("overview", 0, heroHeaderHeightRef.current);
      if (metrics.skills) add("overview", metrics.skills.top, metrics.skills.height);
      if (metrics.builds) add("overview", metrics.builds.top, metrics.builds.height);
      // المواجهات تلات قوايم (شركاء الفريق / قوي ضد / ضيف ضد). كارت واحد بطول
      // سكرينين كان بيخلّي البوستر مربّع؛ بنقسّمه تلات كروت كاملة عند حدود
      // القوايم اللي الكابتشر قاسها.
      if (metrics.counters) {
        const captureIndex = indexByTab["matchups"];
        const bottom = metrics.counters.top + metrics.counters.height;
        const inner = (captureIndex !== undefined ? (shots[captureIndex]?.innerBreaks ?? []) : [])
          .filter((value) => value > metrics.counters.top + 60 && value < bottom - 60)
          .sort((a, b) => a - b);
        // نقط القطع لازم تبقى متباعدة: الحدود اللي جوه بعضها بتعمل كروت
        // بعرض شريط فاضي (كان بيطلع كارتين ٧٢px).
        const picked: number[] = [];
        inner.forEach((value) => {
          const previous = picked.length ? picked[picked.length - 1] : metrics.counters.top;
          if (value - previous > 160) picked.push(value);
        });
        const points = [metrics.counters.top, ...picked.slice(0, 2), bottom];
        points.slice(0, -1).forEach((top, index) => {
          const height = points[index + 1] - top;
          add("matchups", top, height);
        });
      }
      if (metrics.tips) add("playstyle", metrics.tips.top, metrics.tips.height);
      return cards.length >= 2 ? cards : undefined;
    };
    if (shots.length === 0) return;
    const heroNameAr = localizedText(hero.name, "بطل");
    setPosterData({
      title: heroNameAr,
      imageUri: hero.full_image_url || hero.image_url,
      subtitle: [heroLane(hero), heroRole(hero), hero.tier].filter(Boolean).join(" · "),
      tagline: `جرّب دليل ${heroNameAr} من تطبيق هوك هاب`,
      // شريط فيديوهات الشرح في هيدر البوستر (طلب طارق ٢٧ ديسمبر): ٣ ثامبنيل
      // بأيقونة تشغيل، ولو مفيش فيديوهات بيتبعت [] والبوستر بيحط البديل.
      videos: guideVideos.slice(0, 3).map((video) => ({
        thumbnail: video.youtubeId
          ? `https://img.youtube.com/vi/${video.youtubeId}/mqdefault.jpg`
          : null,
        title: localizedText(video.title, "شرح البطل"),
      })),
      captures: shots,
      cards: buildCards(),
      viewportHeight: windowSize.height,
      // عرض المحتوى نفسه (مش عرض النافذة): على الويب التطبيق جوه فريم ٤٣٠px
      // والنافذة أوسع، فكانت البانلات بتطلع عريضة ومضغوطة.
      viewportWidth: contentSizeRef.current.width || windowSize.width,
    });
  };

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
    const trimmedTarget = target?.trim().startsWith("//")
      ? `https:${target.trim()}`
      : target?.trim() || "";
    const isMediaPath =
      trimmedTarget.startsWith("/") || /\.(?:mp4|m4v|mov|webm|m3u8)(?:[?#]|$)/i.test(trimmedTarget);
    const isUrl = /^https?:\/\//i.test(trimmedTarget);
    const videoId = isUrl ? getYoutubeId(trimmedTarget) : isMediaPath ? null : trimmedTarget.trim();
    setVideoModal({
      visible: true,
      video: {
        ...(videoId
          ? { videoId }
          : isUrl || isMediaPath
            ? { url: trimmedTarget }
            : { videoId: trimmedTarget }),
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
        ) : isConnected === false ? (
          // أوفلاين ومفيش نسخة محفوظة من الأبطال: حالة «مفيش اتصال» المشتركة
          // بدل رسالة الخطأ الخام.
          <NoInternetState onRetry={() => void dispatch(fetchHeroes(null))} />
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyMessage}>
              {heroesError ? "تعذر تحميل بيانات البطل." : "لم يتم العثور على هذا البطل."}
            </Text>
            {heroesError && <Text style={styles.emptyMessage}>{heroesError}</Text>}
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => void dispatch(fetchHeroes(null))}
            >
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
      {/* ستاتس بار صلب بلون خلفية الثيم — مفيش صورة وراه ولا شفافية. */}
      <StatusBar
        translucent={false}
        backgroundColor={theme.background}
        // أيقونات الستاتس بار حسب الثيم: فاتحة على الدارك، غامقة على اللايت.
        barStyle={mode === "dark" ? "light-content" : "dark-content"}
      />
      <Animated.View
        pointerEvents={headerCollapsed ? "none" : "auto"}
        style={[
          styles.header,
          {
            top: insets.top + 4,
          },
          headerAnimatedStyle,
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          {/* سهم لوحده فوق صورة البطل: مفيش دايرة ولا حدود، والظل الخفيف بس
              عشان يبان على الأرت الفاتح والغامق. */}
          {/* السهم بلون البرايمري الذهبي زي باقي الشاشات — مش أبيض (٢٣ ديسمبر). */}
          <Ionicons
            name="chevron-forward-outline"
            size={30}
            color={theme.primaryFill}
            style={styles.backIconShadow}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => void handleSharePress()}
          accessibilityRole="button"
          accessibilityLabel="مشاركة"
        >
          <Ionicons
            name="share-social-outline"
            size={24}
            color={theme.primaryFill}
            style={styles.backIconShadow}
          />
        </TouchableOpacity>
      </Animated.View>

      <Animated.View
        pointerEvents={headerCollapsed ? "auto" : "none"}
        style={[styles.collapsedHeader, animatedHeaderStyle]}
      >
        <View style={styles.collapsedContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
          >
            {/* نفس الذهبي في الهيدر المطوي كمان: كان بيبقى أسود/أبيض حسب
                الوضع، فمكانش فيه ثبات لون (٢٣ ديسمبر). */}
            <Ionicons name="chevron-forward-outline" size={26} color={theme.primaryFill} />
          </TouchableOpacity>

          <ImageWithFallback
            uri={hero.image_url}
            style={styles.collapsedAvatar}
            contentFit="cover"
          />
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
          const offsetY = event.nativeEvent.contentOffset.y;
          scrollY.value = offsetY;
          const nextCollapsed = offsetY > 90;
          if (nextCollapsed !== headerCollapsed) setHeaderCollapsed(nextCollapsed);
        }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* صفحة البطل للعرض بس: التعديل بقى من لوحة الإدارة («تعديل محتوى
            الأبطال») ومفيش زرار هنا. */}
        <View ref={contentRef} collapsable={false} onLayout={handleContentLayout}>
          <View
            onLayout={(event) => {
              heroHeaderHeightRef.current = event.nativeEvent.layout.height;
            }}
          >
            <HeroHeader hero={hero} />
          </View>

          <View style={styles.sectionsContainer}>
            <View style={styles.tabs} accessibilityRole="tablist">
              {(
                [
                  ["overview", heroStrings["hero.tab.overview"], "grid-outline"],
                  ["playstyle", heroStrings["hero.tab.gameplay"], "flash-outline"],
                  ["matchups", heroStrings["hero.tab.matchups"], "git-branch-outline"],
                ] as const
              ).map(([key, label, icon]) => {
                const selected = activeTab === key;
                return (
                  <TouchableOpacity
                    key={key}
                    activeOpacity={0.7}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setActiveTab(key)}
                    style={[styles.tab, selected && styles.tabSelected]}
                  >
                    <Ionicons
                      name={icon}
                      size={16}
                      color={selected ? theme.primary : theme.textSecondary}
                    />
                    <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeTab === "overview" && (
              <>
                <HeroSkinsSection hero={hero} />
                <View ref={skillsRef} collapsable={false}>
                  <HeroSkillsSection hero={hero} skills={hero.skills} />
                </View>
                <HeroComboSection hero={hero} />
                <View ref={buildsRef} collapsable={false}>
                  <HeroBuildsSection
                    builds={
                      pulledBuilds && pulledBuilds.length
                        ? pulledBuilds
                        : getHeroBuilds(hero.builds).map((build) => ({
                            ...build,
                            source: { ar: "محتوى تحريري", en: "Editorial" },
                          }))
                    }
                    recommendedArcana={hero.recommended_arcana}
                  />
                </View>
                <HeroPatchHistorySection hero={hero} history={hero.patch_history} />
                {/* «الستات» آخر تاب نظرة عامة: ظاهرة على طول مش أكورديون. */}
                <HeroStatsSection baseStats={hero.base_stats} />
              </>
            )}

            {activeTab === "playstyle" && (
              <>
                <HeroStoryAndGuide
                  hero={hero}
                  hideStoryVideo={hiddenStoryVideoHeroId === String(hero.id)}
                  onPlayVideo={handleStoryVideoPress}
                />
                {/* قسم «نصائح متقدمة» الوحيد في التطبيق: بيجمع نصائح اللعب
                  وذروة القوة والأخطاء الشائعة (اللي كانوا هنا) مع «اختر/تجنب
                  البطل» (اللي كانوا في تاب المواجهات) — عنوان واحد، بدون
                  تكرار. */}
                <View ref={tipsRef} collapsable={false}>
                  <HeroAdvancedTipsSection
                    playstyleTips={hero.playstyle_tips || hero.playstyleGuide || undefined}
                    powerSpikes={hero.power_spikes || undefined}
                    commonMistakes={hero.common_mistakes || undefined}
                    pickWhen={hero.pick_when || undefined}
                    avoidWhen={hero.avoid_when || undefined}
                  />
                </View>
                <HeroVideosSection videos={guideVideos} onPlayVideo={handleVideoPress} />
              </>
            )}

            {activeTab === "matchups" && (
              <>
                {/* تاب المواجهات: المضادات بس (شركاء الفريق / جيد ضد / ضعيف
                  ضد). نصائح متقدمة ونقاط القوة/الضعف اتنقلوا/اتشالوا من هنا. */}
                {/* «نقاط القوة» و«نقاط الضعف» اتشالوا من هنا: نفس الداتا
                  (hero.strengths / hero.weaknesses) بتتعرض في تاب «أسلوب
                  اللعب» جوه HeroStoryAndGuide، فكانوا مكررين. المضادات
                  وملاحظات المواجهة فضلوا زي ما هم. */}
                <View ref={countersRef} collapsable={false}>
                  <HeroCountersSection
                    hero={hero}
                    partnerHeroIds={hero.partnerHeroIds}
                    allHeroes={matchupHeroes ?? allHeroes}
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </Animated.ScrollView>

      {preparingShare && (
        <View style={styles.shareOverlay}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={styles.shareOverlayText}>جاري تجهيز البوستر…</Text>
        </View>
      )}

      <SharePosterModal data={posterData} onClose={() => setPosterData(null)} />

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

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    emptyState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
      gap: SPACING.sm,
    },
    emptyMessage: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "center" },
    emptyButton: {
      minWidth: 140,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.lg,
      borderRadius: RADIUS.sm,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
    },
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
    // سهم الرجوع: ٤٤×٤٤ للمس، من غير أي خلفية مرئية.
    backButton: {
      width: 44,
      height: 44,
      justifyContent: "center",
      alignItems: "center",
    },
    backIconShadow: {
      textShadowColor: "rgba(0,0,0,0.55)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 5,
    },

    scrollContent: {
      paddingBottom: SPACING.lg,
    },

    shareOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.72)",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.sm,
      zIndex: 2000,
    },
    shareOverlayText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },

    collapsedHeader: {
      position: "absolute",

      top: 0,
      left: 0,
      right: 0,

      zIndex: 1001,

      paddingTop: 36,

      paddingHorizontal: SPACING.sm,
      paddingBottom: 8,

      backgroundColor: theme.navbar,

      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    collapsedAvatar: {
      width: 38,
      height: 38,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
    },
    collapsedBadges: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 5, marginTop: 4 },
    collapsedBadge: {
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    collapsedBadgeText: { ...TYPOGRAPHY.caption, color: theme.textSecondary, fontSize: 11 },
    collapsedContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },

    collapsedCenter: {
      flex: 1,
      marginHorizontal: 10,
    },

    collapsedTitleRow: {
      flexDirection: "row-reverse",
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
      minWidth: 30,
      height: 24,

      paddingHorizontal: SPACING.sm,

      borderRadius: RADIUS.sm,

      borderWidth: BORDER.control,

      justifyContent: "center",
      alignItems: "center",
    },

    tierMiniText: {
      ...TYPOGRAPHY.bigCaption,
      // الحرف كان بيتحاذى لتحت في الصندوق: lineHeight ٢٢ لخط ١٢ بيسيب مسافة
      // أكبر تحت، وAndroid بيضيف font padding. فبنخلي سطر النص بارتفاع الحرف
      // نفسه وبنقفل الـfont padding — البادينج فوق وتحت بقى متساوي (٢٣ ديسمبر).
      lineHeight: 14,
      includeFontPadding: false,
      textAlignVertical: "center",
      transform: [{ translateY: 1 }],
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
    heroTextGroup: {
      backgroundColor: theme.surface,
      borderColor: theme.goldHairline,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.lg,
      padding: 14,
      marginBottom: SPACING.md,
    },
    heroTextGroupTitle: {
      ...TYPOGRAPHY.h4,
      color: theme.textPrimary,
      textAlign: "right",
      marginBottom: SPACING.sm,
    },
    heroTextGroupRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 6,
      marginTop: 3,
    },
    heroTextGroupDot: {
      ...TYPOGRAPHY.caption,
      color: theme.textMuted,
      fontSize: 11,
      lineHeight: 20,
    },
    heroTextGroupDotGood: { color: theme.success },
    heroTextGroupDotBad: { color: theme.error },
    heroTextGroupLine: {
      ...TYPOGRAPHY.caption,
      flex: 1,
      color: theme.textSecondary,
      fontSize: 11,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 20,
    },
  });
