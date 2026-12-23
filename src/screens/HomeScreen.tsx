// src/screens/HomeScreen.tsx

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { isAppActive } from "../lib/appLifecycle";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  AppState,
  Pressable,
  ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY, APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import ScreenContainer from "../components/shared/ScreenContainer";
import LoadErrorState from "../components/shared/LoadErrorState";
import AppLoader from "../components/shared/AppLoader";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { setRetryHandler } from "../lib/networkHealth";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../store/store";
import SectionTile from "../components/home/SectionTile";
import { fetchHomeSections, HomeSection } from "../services/homeSections";
import useUiStrings from "../hooks/useUiStrings";
import ToolCard from "../components/home/ToolCard";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import { supabase } from "../lib/supabaseClient";
import { SKELETON_DEFAULTS, readSkeletonCounts, saveSkeletonCounts } from "../lib/skeletonCounts";

// استيراد كل الـ actions بتاعة التحميل
import { fetchHeroes } from "../store/slices/heroesSlice";
import { fetchEmblems } from "../store/slices/emblemsSlice";
import { fetchEquipment } from "../store/slices/equipmentSlice";
import { fetchRecipeComponents } from "../store/slices/recipeComponentsSlice";
import { fetchSpells } from "../store/slices/spellsSlice";
import { fetchTalents } from "../store/slices/talentsSlice";
import { fetchCarousel } from "../store/slices/carouselSlice";
import { getItem, setItem } from "../lib/offlineStore";
import { subscribeReconnect } from "../lib/reconnectBus";

/** آخر قايمة أقسام ناجحة — الرئيسية بتقرا منها أوفلاين. */
const HOME_SECTIONS_CACHE_KEY = "home:sections";
import { fetchFreeBlocks } from "../services/freeScreen";
import {
  FREE_SCREEN_BANNER_SUBTITLE,
  FREE_SCREEN_BANNER_TITLE,
  fetchAppSettings,
} from "../services/appSettings";
import FeaturedCarousel, { CAROUSEL_HEIGHT } from "../components/home/FeaturedCarousel";
import { LoadingBadge } from "../components/shared/ScreenSkeletons";
import { subscribeContent } from "../lib/contentRefresh";
import LiveTournamentCard from "../components/home/LiveTournamentCard";
import { LiveTournament, fetchLiveTournament } from "../services/liveTournament";
import { fetchHokFeed } from "../store/slices/hokFeedSlice";
import { fetchSectionViews } from "../store/slices/sectionViewsSlice";

// صور كروت الأقسام مربوطة بمفتاح القسم (الترتيب والظهور من home_sections).
const SECTION_ART: Record<string, ImageSourcePropType> = {
  heroes: require("../assets/images/cards/heroes.webp"),
  items: require("../assets/images/cards/items.webp"),
  spells: require("../assets/images/cards/spells.jpg"),
  emblems: require("../assets/images/cards/emblems.webp"),
  updates: require("../assets/images/cards/season.jpg"),
  vote: require("../assets/images/cards/tier.jpg"),
};

// نصوص الرئيسية اللي بيحررها الأدمن، والقيمة دي هي الافتراضي لو مفيش صف.
const HOME_STRINGS: Record<string, string> = {
  "home.sections_title": "استكشف الأقسام",
  "home.sections_sub": "كل ما تحتاجه للاحتراف",
  "home.more_button": "عرض المزيد",
  "home.sections_empty": "مفيش أقسام معروضة دلوقتي. جرّب تحدّث الصفحة بعد شوية.",
};

const TOOL_ART: Record<string, ImageSourcePropType> = {
  tier: require("../assets/images/cards/tier.jpg"),
  codes: require("../assets/images/cards/codes.webp"),
  compare: require("../assets/images/cards/compare.jpg"),
};

// شبكة «استكشف الأقسام»: ستة عناصر، اتنين في السطر (2×3). الأركانا ومقارنة
// البيلد اتشالوا من هنا بقرار طارق (الأهم الأبطال والمعدات)، والاتنين ليهم
// مكان في «استكشف المزيد». أي عنصر جديد بيتضاف في القايمة دي وبس.
// كل قد إيه بنسأل عن صف البطولة المباشرة طول ما الشاشة مفتوحة.
const LIVE_TOURNAMENT_POLL_MS = 60_000;

// نسخة مدمجة مطابقة لصفوف home_sections الحالية (نفس المفاتيح والعناوين
// والمسارات). بتترسم من أول فريم عشان الرئيسية تطلع كاملة مرة واحدة — من غير
// ما الكروت تظهر متأخرة — والداتا من الجدول بتستبدلها أول ما توصل.
const DEFAULT_TOOL_SECTIONS = [
  { key: "tier", title: "تير ليست", route: "TierList", img: TOOL_ART.tier },
  { key: "codes", title: "أكواد الاسترداد", route: "RedeemCodes", img: TOOL_ART.codes },
  { key: "compare", title: "قارن البيلد", route: "BuildCompare", img: TOOL_ART.compare },
];

const DEFAULT_VISIBLE_SECTIONS = [
  { key: "heroes", title: "الأبطال", subtitle: "تعرف على الأبطال", route: "HeroesList" },
  { key: "items", title: "المعدات", subtitle: "ابنِ أقوى العتاد", route: "ItemsList" },
  { key: "spells", title: "التعويذات", subtitle: "اختر تعويذاتك", route: "SpellsList" },
  { key: "emblems", title: "الأركانا", subtitle: "خصص قدراتك", route: "EmblemsList" },
];

// ذاكرة داخل الجلسة للرئيسية: أول ما الأقسام والكاروسيل يترسموا مرة، أي رجوع
// للرئيسية بيعرض نفس المحتوى فورًا — من غير لودينج ولا وميض، أونلاين وأوفلاين.
// اللودينج مسموح بس في أول فتحة خالص والتطبيق لسه مامعاهوش داتا.
let homeSectionsMemory: HomeSection[] | null = null;

/**
 * بتقرا كاش الأقسام من التخزين **قبل** ما الشاشة تتركّب (من بوابة التشغيل في
 * App.tsx). من غيرها الشاشة كانت بتتركّب بـ`homeSectionsMemory = null`،
 * و`sectionsLoading` بتبقى true، فيظهر «جاري تحميل الأقسام...» وسكلتون لحظة
 * الفتح رغم إن الكاش موجود — ده اللي كان بيحصل في الفتح البارد.
 */
export async function hydrateHomeSectionsCache(): Promise<void> {
  if (homeSectionsMemory && homeSectionsMemory.length > 0) return;
  try {
    const cached = await getItem<HomeSection[]>(HOME_SECTIONS_CACHE_KEY);
    if (cached && cached.length > 0) homeSectionsMemory = cached;
  } catch {
    // فشل قراءة الكاش مش خطأ قاتل: الشاشة هتقرا الشبكة زي العادي.
  }
}
/** المسافة بين الهيدر والكاروسيل — لازم تساوي مسافة الكاروسيل لعنوان الأقسام. */
const HOME_CAROUSEL_GAP = 15;
/** المسافة بين الكاروسيل وعنوان «استكشف الأقسام» (نفس قيمة اللي فوق + ١ بوردر). */
const HOME_SECTIONS_GAP = 5;

let homeCarouselReadyMemory = false;

export default function HomeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const strings = useUiStrings(HOME_STRINGS);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();

  // البطولة المباشرة: بتتقرأ كل مرة الشاشة تظهر، فالكارت بيختفي لوحده أول ما
  // is_live ترجع false من غير ما نعمل أي حاجة.
  const [liveTournament, setLiveTournament] = useState<LiveTournament | null>(null);
  // عرض الـScrollView نفسه: الكاروسيل بياخد منه ارتفاعه (نسبة الأرت)، وقياس
  // الحاوية جوه المحتوى كان بيطلع عرض الكاروسيل نفسه مش العمود.
  const [viewportWidth, setViewportWidth] = useState<number | null>(null);
  // أقسام الرئيسية: الظهور والترتيب من الداتا، والافتراضي هو اللي في الكود.
  const [homeSections, setHomeSections] = useState<HomeSection[]>(homeSectionsMemory ?? []);
  const [sectionsError, setSectionsError] = useState<string | null>(null);
  // «بيتحمّل» ≠ «مفيش أقسام»: لازم نعرف القراءة لسه شغالة عشان نعرض سكلتون
  // بدل ما نقول للمستخدم إن الأدمن شايل الأقسام وهو لسه بيستنى الرد.
  // عدد بلوكات السكلتون = آخر عدد كروت حقيقي شافه المستخدم (مش رقم ثابت).
  const [skeletonCounts, setSkeletonCounts] = useState(SKELETON_DEFAULTS);
  const [sectionsLoading, setSectionsLoading] = useState(homeSectionsMemory === null);
  // cache-first: الكاش بيتعرض فورًا واللودينج مايظهرش غير لما مفيش كاش خالص.
  // الشبكة بتحدّث في الخلفية (stale-while-revalidate) من غير أي فلاش.
  const loadHomeSections = useCallback(async () => {
    const cached = await getItem<HomeSection[]>(HOME_SECTIONS_CACHE_KEY);
    if (cached && cached.length > 0) {
      setHomeSections(cached);
      homeSectionsMemory = cached;
      setSectionsError(null);
      setSectionsLoading(false);
    } else if (!homeSectionsMemory || homeSectionsMemory.length === 0) {
      // مفيش كاش خالص — دي الحالة الوحيدة اللي السكلتون فيها مسموح.
      setSectionsLoading(true);
    } else {
      // عندنا داتا معروضة أصلًا: التحديث بيمشي في الخلفية من غير فلاش.
      setSectionsLoading(false);
    }
    const result = await fetchHomeSections();
    if (result.error) {
      // أوفلاين: آخر قايمة ناجحة بتتعرض بدل شاشة الخطأ، عشان الرئيسية تفضل
      // كاملة من الكاش زي باقي البيانات.
      if (cached && cached.length > 0) {
        setSectionsLoading(false);
        return;
      }
      setSectionsError(result.error);
      setSectionsLoading(false);
      return;
    }
    setHomeSections(result.data);
    homeSectionsMemory = result.data;
    setSectionsError(null);
    if (result.data.length > 0) void setItem(HOME_SECTIONS_CACHE_KEY, result.data);
    setSectionsLoading(false);
  }, []);
  const loadLiveTournament = useCallback(async () => {
    const row = await fetchLiveTournament();
    setLiveTournament(row);
  }, []);
  // بنعيد القراءة كل دقيقة طول ما الرئيسية مفتوحة، وكمان أول ما التطبيق يرجع
  // من الخلفية. من غير كده الكارت كان بيفضل زي ما هو لو الصف بقى null والبث خلص
  // والتطبيق قاعد مفتوح — يعني «مباشر الآن» تفضل ظاهرة بعد نهاية البث.
  useFocusEffect(
    useCallback(() => {
      void loadHomeSections();
    }, [loadHomeSections]),
  );

  // لما النت يرجع، الأقسام بتتحمّل تاني لوحدها.
  useEffect(() => subscribeReconnect(() => void loadHomeSections()), [loadHomeSections]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void loadLiveTournament();
      const timer = setInterval(() => {
        if (alive && isAppActive()) void loadLiveTournament();
      }, LIVE_TOURNAMENT_POLL_MS);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }, [loadLiveTournament]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void loadLiveTournament();
    });
    return () => sub.remove();
  }, [loadLiveTournament]);

  // سحب كل تواريخ المزامنة
  const { lastSync: heroesLastSync } = useSelector((state: RootState) => state.heroes);
  const { lastSync: emblemsLastSync } = useSelector((state: RootState) => state.emblems);
  const { lastSync: equipmentLastSync } = useSelector((state: RootState) => state.equipment);

  const { lastSync: recipeComponentsLastSync } = useSelector(
    (state: RootState) => state.recipeComponents,
  );

  const { lastSync: spellsLastSync } = useSelector((state: RootState) => state.spells);
  const { lastSync: talentsLastSync } = useSelector((state: RootState) => state.talents);
  // بانر «الشاشة الحرّة» بيظهر بس لما يبقى فيه بلوكات ظاهرة في الجدول،
  // وعنوانه وسطره من app_settings (الأدمن هو اللي بيكتبهم).
  const [freeBanner, setFreeBanner] = useState<{ title: string; subtitle: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const blocks = await fetchFreeBlocks();
        if (!alive) return;
        if (!blocks.length) {
          setFreeBanner(null);
          return;
        }
        const settings = await fetchAppSettings([
          FREE_SCREEN_BANNER_TITLE,
          FREE_SCREEN_BANNER_SUBTITLE,
        ]);
        if (!alive) return;
        setFreeBanner({
          title: settings[FREE_SCREEN_BANNER_TITLE] || "الشاشة الحرّة",
          subtitle: settings[FREE_SCREEN_BANNER_SUBTITLE] || "محتوى مختار من فريق HOK Hub",
        });
      } catch {
        if (alive) setFreeBanner(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const {
    lastSync: carouselLastSync,
    data: carouselSlides,
    status: carouselStatus,
  } = useSelector((state: RootState) => state.carousel);
  const { lastSync: feedLastSync } = useSelector((state: RootState) => state.hokFeed);
  const { status: sectionViewsStatus } = useSelector((state: RootState) => state.sectionViews);

  useEffect(() => {
    if (sectionViewsStatus === "idle" || sectionViewsStatus === "failed") {
      void dispatch(fetchSectionViews());
    }
  }, [dispatch, sectionViewsStatus]);

  useEffect(() => {
    dispatch(fetchHeroes(heroesLastSync));
    dispatch(fetchEmblems(emblemsLastSync));
    dispatch(fetchEquipment(equipmentLastSync));
    dispatch(fetchRecipeComponents(recipeComponentsLastSync));
    dispatch(fetchSpells(spellsLastSync));
    dispatch(fetchTalents(talentsLastSync));
    dispatch(fetchCarousel(carouselLastSync));
    dispatch(fetchHokFeed(feedLastSync));
    // المزامنة بتتشغّل مرة عند فتح الرئيسية. لو حطينا الـ*LastSync هنا، كل ما
    // مصدر يزامن بنغيّر الوقت اللي بيعيد تشغيل الإيفكت نفسه (حلقة طلبات).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // حالة الفشل: الرئيسية كانت بتفضل على الـskeleton للأبد لو أي مصدر فشل في
  // أول تحميل (من غير نت مثلًا)، لأن الشرط كان على آخر مزامنة بس. بقى فيه
  // status من كل شرائح الداتا، ولو أي واحدة failed ولسه مفيش داتا بنعرض خطأ
  // وزرار إعادة محاولة بدل skeleton أبدي.
  // مفيش بوابة تحميل على مستوى الشاشة: كل بلوك بيقرر لنفسه. الشرط القديم
  // (`isInitialLoading` = آخر مزامنة لكل الشرائح) كان بيحبس الصفحة كلها على
  // سبع شرائح أغلبها مش مستخدم في الرئيسية أصلًا (الأبطال/المعدات/التعويذات…
  // دي بيانات شاشات تانية)، فأي واحدة بطيئة كانت بتمنع الكاروسيل والأقسام
  // من الظهور. `lastSync` بقى معناه «فيه داتا محفوظة» مش «استنى الكل».
  // «جاهز» = عندنا شرائح نعرضها، مش «فيه lastSync من الشبكة». الكاش بيتحمّل
  // قبل ما الشاشة تتركّب (App.tsx)، فالداتا موجودة من أول رسم — لكن lastSync
  // بيفضل null لحد أول رد شبكة، فالكاروسيل كان بيعرض سكلتون والأقسام ظاهرة
  // (الشاشة كانت بتمتلا بالترتيب الغلط).
  // «جاهز» = عندنا شرائح، أو الطلب خلص (نجح أو فشل). السكلتون مايفضلش شغال
  // للأبد لو الشبكة رجعت صفر شرائح أو فشلت — كان بيحصل إن lastSync بيفضل
  // null في الحالتين، فالكاروسيل يقعد «بيحمّل» على طول.
  // الطلب خلص (نجح أو فشل) — يعني مفيش داعي للودر لو مفيش شرائح.
  const carouselResolved = carouselStatus === "succeeded" || carouselStatus === "failed";
  const carouselReady =
    carouselSlides.length > 0 ||
    Boolean(carouselLastSync) ||
    carouselStatus === "succeeded" ||
    carouselStatus === "failed" ||
    homeCarouselReadyMemory;
  useEffect(() => {
    if (carouselReady) homeCarouselReadyMemory = true;
  }, [carouselReady]);

  const retryAll = useCallback(() => {
    dispatch(fetchHeroes(null));
    dispatch(fetchEmblems(null));
    dispatch(fetchEquipment(null));
    dispatch(fetchRecipeComponents(null));
    dispatch(fetchSpells(null));
    dispatch(fetchTalents(null));
    dispatch(fetchCarousel(null));
    dispatch(fetchHokFeed(null));
  }, [dispatch]);

  // الشريط العلوي («السيرفر مش بيرد») بيستخدم الزرار ده لإعادة المحاولة على
  // الشاشة اللي المستخدم واقف عليها.
  useEffect(() => setRetryHandler(retryAll), [retryAll]);

  // صف الكروت الصغيرة تحت الشبكة: من home_sections (scope=home, row=tools).
  const toolSections = useMemo(() => {
    const rows = homeSections.filter(
      (section) => section.scope === "home" && section.row === "tools" && section.is_visible,
    );
    // مفيش خطة ب: لو الأدمن خبّى الصف كله، الصف مايظهرش. النسخة القديمة
    // اللي كانت في الكود كانت بترجّع أقسام مش موجودة في الأدمن خلاص.
    if (rows.length === 0) return DEFAULT_TOOL_SECTIONS;
    return rows.map((section) => ({
      key: section.key,
      title: section.title_ar,
      route: section.route,
      img: TOOL_ART[section.key] ?? TOOL_ART.tier,
    }));
  }, [homeSections]);

  // الظهور والترتيب من الداتا؛ لو الجدول لسه فاضي بنرجع للافتراضي.
  const visibleSections = useMemo(() => {
    const rows = homeSections.filter(
      (section) => section.is_visible && section.scope === "home" && section.row === "tiles",
    );
    if (rows.length === 0) return DEFAULT_VISIBLE_SECTIONS;
    return rows.map((section) => ({
      key: section.key,
      title: section.title_ar,
      subtitle: section.subtitle_ar ?? "",
      route: section.route,
    }));
  }, [homeSections]);

  // تحديثات الأدمن بتوصل فورًا: أقسام/كاروسيل اتغيروا → نعيد القراءة.
  useEffect(() => {
    const unsubscribeSections = subscribeContent("sections", () => void loadHomeSections());
    const unsubscribeCarousel = subscribeContent(
      "carousel",
      () => void dispatch(fetchCarousel(null)),
    );
    return () => {
      unsubscribeSections();
      unsubscribeCarousel();
    };
  }, [loadHomeSections, dispatch]);

  // نقرأ آخر عدد محفوظ مرة واحدة، ونحفظ الجديد بعد أي تحميل ناجح.
  useEffect(() => {
    void readSkeletonCounts().then(setSkeletonCounts);
  }, []);

  useEffect(() => {
    if (sectionsLoading || sectionsError) return;
    const cards = visibleSections.length;
    const tools = toolSections.length;
    if (cards === 0 && tools === 0) return;
    saveSkeletonCounts({
      homeCards: cards > 0 ? cards : skeletonCounts.homeCards,
      toolCards: tools > 0 ? tools : skeletonCounts.toolCards,
    });
  }, [
    sectionsLoading,
    sectionsError,
    visibleSections.length,
    toolSections.length,
    skeletonCounts.homeCards,
    skeletonCounts.toolCards,
  ]);

  // رأس «الأقسام» نصوصه من ui_strings (مش من الداتا)، فبيترسم زي ما هو في
  // حالة التحميل وحالة المحتوى — عشان الشبكة تقعد في نفس مكانها بالظبط.
  const sectionsHead = (
    <View style={styles.sectionHead}>
      <View style={styles.sectionHeadTail}>
        <TouchableOpacity
          style={styles.moreButton}
          onPress={() => navigation.navigate("ExploreMore")}
          accessibilityRole="button"
          accessibilityLabel="عرض المزيد"
          // الهدف للمس 36px+ من غير ما الشكل ياخد بوردر أو خلفية.
          hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
        >
          <Text style={styles.moreText}>{strings["home.more_button"]}</Text>
          <Ionicons name="chevron-back" size={13} color={theme.primary} />
        </TouchableOpacity>
      </View>
      <View style={styles.sectionHeadRight}>
        <View style={styles.sectionRule} />
        <View>
          <Text style={styles.sectionTitle}>{strings["home.sections_title"]}</Text>
          <Text style={styles.sectionSub}>{strings["home.sections_sub"]}</Text>
        </View>
      </View>
    </View>
  );

  return (
    // من غير "top": الهيدر بيحجز مساحة شريط الحالة، فكانت بتتحجز تاني وبتعمل
    // فراغ كبير بين الهيدر والكاروسيل.
    <ScreenContainer withImage edges={["left", "right", "bottom"]}>
      <ScrollView
        onLayout={(event) => {
          const next = Math.round(event.nativeEvent.layout.width);
          if (next > 0) setViewportWidth((current) => (current === next ? current : next));
        }}
        contentContainerStyle={[styles.container, { paddingBottom: 110 + insets.bottom }]}
        // مش بنرسم الأقسام اللي برّه الشاشة قبل ما تتحاج، فالرام والتمرير
        // أخف على الأجهزة الصغيرة.
        removeClippedSubviews
      >
        {/* الكاروسيل بلوك لوحده: بيظهر أول ما شرائحه توصل. طول ما مفيش شرائح
              (الكاروسيل مش مدمج في الباكدج) بنعرض لودر في النص جوه كونتينر
              بنفس ارتفاع الكاروسيل بالظبط — فمفيش قفزة لما الشرائح تنزل. */}
        <View style={{ marginTop: HOME_CAROUSEL_GAP }}>
          {/* الرسم بيعتمد على وجود شرائح فعلية، مش على «جاهز»: قبل كده كان
              ممكن يطلع الكاروسيل فاضي لحظة (الطلب خلص والشرائح لسه) فيبان
              كأنه ظهر واختفى ورجع. دلوقتي: لودر ثابت لحد ما أول شريحة توصل،
              وبعدها الكاروسيل مرة واحدة من غير إعادة تركيب. */}
          {carouselSlides.length > 0 ? (
            <FeaturedCarousel width={viewportWidth ? viewportWidth - 30 : undefined} />
          ) : carouselResolved ? null : (
            <View style={[styles.skeletonCarousel, styles.carouselLoader]}>
              {/* لوجو التطبيق + اللودر في نفس مكان الكارت، ويفضلوا لحد ما
                  صورة الشريحة تخلص تحميل (بوابة الجاهزية جوه الكاروسيل). */}
              <AppLoader visible mode="inline" />
            </View>
          )}
        </View>

        {/* بانر الشاشة الحرّة: فوق كارت المباشر، وبيفتح الشاشة اللي الأدمن
              بيرتب محتواها من لوحة الإدارة. */}
        {freeBanner ? (
          <Pressable
            onPress={() => navigation.navigate("FreeScreen")}
            accessibilityRole="button"
            accessibilityLabel={freeBanner.title}
            style={({ pressed }) => [styles.freeBanner, pressed && styles.freeBannerPressed]}
          >
            <LinearGradient
              pointerEvents="none"
              colors={[theme.primary + "26", theme.card, theme.card]}
              start={{ x: 1, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.freeBannerText}>
              <Text style={styles.freeBannerTitle}>{freeBanner.title}</Text>
              <Text style={styles.freeBannerSub}>{freeBanner.subtitle}</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color={theme.primary} />
          </Pressable>
        ) : null}

        {liveTournament ? (
          <View style={styles.liveCardRow}>
            <LiveTournamentCard
              tournament={liveTournament}
              onPress={() => navigation.navigate("LiveTournament")}
            />
          </View>
        ) : null}
        {/* العنوان على يمين السطر (بداية العربي) و«عرض المزيد» في الطرف المقابل.
              ترتيب العناصر في الصف هو اللي بيحدد الناحية، فالعنوان آخر عنصر. */}
        {sectionsHead}
        <View style={styles.gridContainer}>
          {/* بدج واحد للشاشة، عايم فوق الشبكة ومالوش أي مساحة في الـlayout. */}
          {sectionsLoading ? <LoadingBadge label="جاري تحميل الأقسام..." /> : null}
          {sectionsLoading ? (
            // سكلتون للشبكة وهي بتتحمّل: نفس cardWrapper بتاع الكروت الحقيقية
            // (٥٠٪ بودنج ٦) فالكروت بتطلع في نفس مكان البلوكات بالظبط.
            Array.from({ length: skeletonCounts.homeCards }).map((_, index) => (
              <View key={`sec-skeleton-${index}`} style={styles.cardWrapper}>
                <View
                  style={[
                    styles.cardSkeleton,
                    { backgroundColor: theme.skeleton, borderColor: theme.border },
                  ]}
                />
              </View>
            ))
          ) : sectionsError && isConnected ? (
            // بلوك الخطأ للخادم بس. لو الجهاز نفسه من غير نت، الكروت الستة
            // المدمجة في التطبيق (وصورها معاها) هي الأنسب — مستخدم أول مرة
            // كان بيشوف «تعذر تحميل الأقسام» بدل ما يشوف الأقسام.
            <View style={styles.sectionsErrorWrap}>
              <LoadErrorState
                message="مشكلة في الإنترنت. تعذر تحميل الأقسام."
                offline={!isConnected}
                onRetry={retryAll}
              />
            </View>
          ) : visibleSections.length === 0 ? (
            <Text style={styles.sectionsEmpty}>{strings["home.sections_empty"]}</Text>
          ) : null}
          {visibleSections.map((item) => (
            <View key={item.key} style={styles.cardWrapper}>
              <SectionTile
                title={item.title}
                subtitle={item.subtitle}
                imageSource={SECTION_ART[item.key] ?? SECTION_ART.heroes}
                onPress={() => {
                  if (["heroes", "items", "spells", "emblems"].includes(item.key)) {
                    void supabase.rpc("increment_section_view", { p_section_key: item.key }).then(
                      () => undefined,
                      () => undefined,
                    );
                  }
                  navigation.navigate(item.route as never);
                }}
              />
            </View>
          ))}
        </View>
        {toolSections.length > 0 || sectionsLoading ? <View style={styles.divider} /> : null}
        <View style={{ flexDirection: "row-reverse", gap: 10, marginTop: 12 }}>
          {sectionsLoading
            ? // سكلتون لصف الكروت الصغيرة: ٣ بلوكات بنفس مقاس كارت الأداة.
              Array.from({ length: skeletonCounts.toolCards }).map((_, index) => (
                <View key={`tool-skeleton-${index}`} style={styles.toolSkeleton} />
              ))
            : null}
          {toolSections.map((c) => (
            <ToolCard
              key={c.route}
              title={c.title}
              imageSource={c.img}
              onPress={() => navigation.navigate(c.route as never)}
            />
          ))}
        </View>
        {/* باب «دليل اللاعب»: صف عريض لوحده تحت صف الأدوات — نفس إحساس صفوف
            شاشة الحساب (خلفية الكارت + هايرلاين ذهبي + أيقونة يمين + سهم
            شمال). مش تايل صغير وسط الأدوات عشان يبان إنه باب مستقل. */}
        <TouchableOpacity
          style={styles.guideRow}
          activeOpacity={0.9}
          onPress={() => navigation.navigate("Guide" as never)}
          accessibilityRole="button"
          accessibilityLabel="دليل اللاعب"
        >
          <View style={styles.guideRowIcon}>
            <Ionicons name="book-outline" size={17} color={theme.primary} />
          </View>
          <View style={styles.guideRowText}>
            <Text style={styles.guideRowTitle}>دليل اللاعب</Text>
            <Text style={styles.guideRowSub}>البوسز، خطة الماتش، وأبطال تبدأ بيهم</Text>
          </View>
          <Ionicons name="chevron-back" size={15} color={theme.primary} />
        </TouchableOpacity>
        {/* إخلاء المسؤولية: سطر واحد تحت آخر المحتوى، بنفس صياغة «عن التطبيق»
            بس مختصر. الأسماء اللاتينية معزولة بـU+2066/2069 عشان اتجاه النص. */}
        <Text style={styles.unofficialNote}>
          {"تطبيق غير رسمي من صنع المعجبين — غير تابع لـ \u2066Tencent\u2069 أو \u2066TiMi\u2069 أو \u2066Level Infinite\u2069. أسماء اللعبة وعلاماتها التجارية ملك أصحابها."}
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { paddingHorizontal: 15 },
    guideRow: {
      marginTop: 10,
      minHeight: 54,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    guideRowIcon: {
      width: 34,
      height: 34,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
    },
    guideRowText: { flex: 1, alignItems: "flex-end" },
    guideRowTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 14,
      lineHeight: 22,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    guideRowSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 16,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    unofficialNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      lineHeight: 17,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: 18,
      marginBottom: 4,
      paddingHorizontal: 6,
    },
    title: {
      ...TYPOGRAPHY.h1,
      color: theme.textHighlight,
      writingDirection: "rtl",
      marginBottom: 10,
    },
    editRow: { alignItems: "flex-start", marginTop: 8 },
    liveCardRow: { marginTop: 10 },
    freeBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 64,
      marginTop: 10,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      overflow: "hidden",
    },
    freeBannerPressed: { opacity: 0.85 },
    freeBannerText: { flex: 1, gap: 2 },
    freeBannerTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    freeBannerSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    editRowInline: { marginStart: 10 },
    sectionHead: {
      // العنوان على ناحية و«عرض المزيد» على الناحية التانية.
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      // نفس المسافة اللي بين الهيدر والكاروسيل (١٦px) — كانت ٦.
      marginTop: HOME_SECTIONS_GAP,
      marginBottom: 8,
    },
    sectionHeadRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    sectionRule: {
      width: 3,
      height: 34,
      borderRadius: 2,
      backgroundColor: theme.primary,
    },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 17,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    sectionSub: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12.5,
      color: theme.sectionSubtitle,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 1,
    },

    gridContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      marginHorizontal: -6,
    },
    cardWrapper: { width: "50%", padding: 6 },
    // بلوك بنفس ارتفاع كارت القسم الحقيقي (SectionTile = 108) وبنفس الهوامش،
    // فالشبكة ما بتتحركش لما الكروت الحقيقية تظهر.
    cardSkeleton: { height: 108, borderRadius: RADIUS.md, borderWidth: 1 },
    toolSkeleton: {
      flex: 1,
      // نفس ارتفاع كارت الأداة الحقيقي (ToolCard = 76) عشان الصف ما يتزحزحش.
      height: 76,
      borderRadius: 14,
      backgroundColor: theme.skeleton,
    },
    sectionsErrorWrap: { width: "100%", paddingVertical: 10 },
    sectionsEmpty: {
      width: "100%",
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      lineHeight: 22,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "center",
      paddingVertical: 26,
    },
    divider: {
      height: 1,
      marginTop: 16,
      marginBottom: 2,
      backgroundColor: theme.goldHairline,
    },
    sectionHeadTail: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    // نص + سهم بس، من غير بوردر ولا خلفية (الشاشة بقت مليانة بدجات).
    // الشكل القديم (pill) مسيبه تحت معلّق للرجوع بسطر واحد.
    moreButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      minHeight: 30,
      paddingHorizontal: 0,
      paddingVertical: 0,
      // height: 30,
      // paddingHorizontal: 10,
      // borderRadius: 999,
      // borderWidth: 1,
      // borderColor: theme.goldBorder,
      // backgroundColor: theme.surface,
    },
    moreText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      color: theme.primary,
      writingDirection: "rtl",
    },
    carouselLoader: { alignItems: "center", justifyContent: "center" },
    skeletonCarousel: {
      width: "100%",
      // نفس ارتفاع الكاروسيل الحقيقي بالظبط (نفس الثابت) عشان مفيش أي إزاحة.
      height: CAROUSEL_HEIGHT,
      borderRadius: RADIUS.xl,
      backgroundColor: theme.skeleton,
      // الـwrapper الحقيقي عليه marginBottom SPACING.md.
      marginBottom: SPACING.md,
    },
    tierCard: {
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.primary,
      padding: 16,
      marginTop: 5,
    },
    tierCardTitle: { ...TYPOGRAPHY.h4, color: theme.primary, writingDirection: "rtl" },
    tierCardSub: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      writingDirection: "rtl",
      marginTop: 4,
    },
  });
