import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Linking,
  Animated,
  Easing,
  ImageSourcePropType,
} from "react-native";
import Carousel, { ICarouselInstance } from "react-native-reanimated-carousel";
import { useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image as ExpoImage } from "expo-image";

import { RootState } from "../../store/store";
import { CarouselItem } from "../../store/slices/carouselSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY, SECTION_TYPE, TYPE } from "../../theme/typography";
import { SPACING, RADIUS } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";

import ImageWithFallback from "../shared/ImageWithFallback";
import GradientText from "../shared/GradientText";
import AppLoader from "../shared/AppLoader";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import { resolveDestination } from "../../services/destinations";

const { width } = Dimensions.get("window");

/**
 * عرض الكاروسيل: عرض الشاشة ناقص حشو الرئيسية (١٥×٢).
 * على الويب التطبيق بيرسم في عمود أضيق من نافذة المتصفح، فبناخد الأصغر بين
 * عرض النافذة وعرض العمود (#root). على الموبايل الاتنين واحد، فالنتيجة
 * مطابقة تمامًا للي كانت.
 */
function measureCarouselWidth(): number {
  const win = Dimensions.get("window").width;
  let column = win;
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const root = document.getElementById("root");
    if (root && root.clientWidth > 0) column = root.clientWidth;
  }
  return Math.max(0, Math.min(win, column) - 30);
}

/** مقاس افتراضي للفريم الأول / لما القياس مش متاح. */
const FALLBACK_WIDTH = width - 30;

/** ارتفاع الكاروسيل لعرض معيّن: نسبة الأرت نفسه، فالارتفاع بيتحسب من العرض. */
export const carouselHeightFor = (boxWidth: number) => Math.round(boxWidth / CAROUSEL_ART_RATIO);
// الأرت مقاسه 1074×444 (نسبة 2.4189:1). أي ارتفاع مش بنسبة الأرت بيقصّ منه:
// 148 كان بيقص 10% من الطول (وبيقطع آخر سطر)، و180 كان بيقص من العرض ويطلّع
// الكاركتر بره الإطار. فالارتفاع بيتحسب من نسبة الأرت نفسه — الصورة تبان كاملة
// زي الأصل على أي عرض شاشة، من غير قص ولا أشرطة فاضية.
export const CAROUSEL_ART_RATIO = 1074 / 444;
/** القيمة الافتراضية (شاشة الموبايل) — بتستخدمها السكلتونات قبل القياس. */
export const CAROUSEL_HEIGHT = Math.round(FALLBACK_WIDTH / CAROUSEL_ART_RATIO);

// The designed slides ship as artwork: the hero art is baked into the image,
// and the card draws the copy, the CTA and the pagination on top. Their
// colours come from the artwork tokens, which are the same in both modes
// because they sit on the picture rather than on the app surface.

// الكاروسيل بقى بيقرا من carousel_items: الأدمن بيرفع الصورة ويحط الزرار ومكانه.
// الشرائح المصمّمة اللي جوه الكود فضلت كـ fallback بس — لو مفيش ولا شريحة
// مفعّلة في الجدول، الرئيسية بتعرضهم زي ما هي عشان مفيش حاجة تبوظ.
const SHOW_REMOTE_CAROUSEL = true;

/**
 * سلايد الموسم: النص بتاعه مش محروق في الصورة — الكود بيرسمه.
 * ليه: رقم الموسم لازم يتغيّر لوحده من الداتا (16 النهارده، 17 لما ينزل)،
 * ولو الرقم محروق في الأرت كان هيقعد غلط لحد ما حد يفتكر يعمل صورة جديدة.
 * الخط هو خط التطبيق (Tajawal) والتدرّج هو تدرّج الدهبي بتاع الأرت.
 */
const SEASON_SLIDE_ID = "season-updates";
const SEASON_SUBTITLE = "أبطال جدد وتعديلات وبطاقات ميتا محدثة";

const BAKED_SLIDES: BakedSlide[] = [
  {
    kind: "baked",
    id: "community",
    image: require("../../assets/images/carousel/slide3_community.webp"),
    badge: "المجتمع",
    cta: "انضم للمجتمع",
    target: "Community",
    priority: 10,
    // سلايد المجتمع: الصورة بس + الزرار. مفيش أي نص من الكود فوقها،
    // والأرت نفسه مفيهوش نص محروق.
  },
  {
    kind: "baked",
    id: SEASON_SLIDE_ID,
    image: require("../../assets/images/carousel/slide1_updates.webp"),
    badge: "",
    cta: "استكشف الآن",
    target: "Updates",
    priority: 30,
    // الأرت بيحط الكاركتر على اليمين والفاضي على الشمال، فالنص بيتكتب
    // في النص الشمال زي ما التصميم الأصلي كان.
    textSide: "left",
    season: true,
  },
  {
    kind: "baked",
    id: "hero-voting",
    image: require("../../assets/images/carousel/slide2_vote.webp"),
    badge: "تصويت الأبطال",
    cta: "صوّت الآن",
    target: "HeroRanking",
    priority: 20,
  },
];

type BakedSlide = {
  kind: "baked";
  id: string;
  image: ImageSourcePropType;
  badge: string;
  cta: string;
  target: string;
  /** ترتيب الشريحة في الكاروسيل (زي priority بتاع صفوف الجدول). */
  priority: number;
  /** When set, the slide draws its own copy instead of relying on baked text. */
  title?: string;
  subtitle?: string;
  bullets?: string[];
  /** ناحية بلوك النص فوق الأرت. الافتراضي يمين (زي باقي الشرائح). */
  textSide?: "left" | "right";
  /** شريحة الموسم: العنوان والرقم بيتحسبوا من الداتا وقت العرض. */
  season?: boolean;
};

type FeedRow = { season_id?: string | null; season_name?: string | null };

/** رقم الموسم من الداتا: أعلى رقم في season_name أو season_id. */
function readSeasonNumber(items: FeedRow[]): number | null {
  let best: number | null = null;
  for (const item of items) {
    for (const raw of [item?.season_name, item?.season_id]) {
      if (typeof raw !== "string") continue;
      const match = /\d+/.exec(raw);
      if (!match) continue;
      const value = Number.parseInt(match[0], 10);
      if (Number.isFinite(value) && (best === null || value > best)) best = value;
    }
  }
  return best;
}

/** معرّف الموسم اللي بيتفلتر بيه فيد التحديثات (season_id زي ما هو في الجدول). */
function readSeasonId(items: FeedRow[], seasonNumber: number | null): string | null {
  if (seasonNumber === null) return null;
  for (const item of items) {
    const id = item?.season_id;
    if (
      typeof id === "string" &&
      /\d+/.test(id) &&
      Number.parseInt(id.replace(/\D+/g, ""), 10) === seasonNumber
    ) {
      return id;
    }
  }
  return String(seasonNumber);
}

/** صف الكاروسيل القديم بتاع شاشة التحديثات — بقى السلايد بيتولد في الكود. */
function isSeasonDestination(item: CarouselItem): boolean {
  if (item.action_type !== "navigate" || !item.action_value) return false;
  return item.action_value.split("?")[0].trim() === "Updates";
}

type RemoteSlide = { kind: "remote"; id: string; item: CarouselItem };

type Slide = BakedSlide | RemoteSlide;

/** ترتيب الشريحة: من صف الجدول أو من الشرائح المصمّمة. */
function priorityOf(slide: Slide): number {
  return slide.kind === "remote" ? (slide.item.priority ?? 0) : (slide.priority ?? 0);
}

export default function FeaturedCarousel({ width }: { width?: number } = {}) {
  // الوجهات جاية من الداتا كنص (action_value)، فبنوصّف اللي بنستخدمه بس.
  const navigation = useNavigation<{ navigate: (name: string, params?: object) => void }>();
  const { theme, mode } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const carouselRef = useRef<ICarouselInstance | null>(null);
  // مفتاح واحد للجاهزية: بيروح true مرة واحدة وخلاص — مابيرجعش false أبدًا.
  // قبل كده كان بيرجع false لما الشرائح تتغيّر، واللودر كان بيتشال ويترجع
  // (unmount/remount) في النص — وده اللي كان بيبان وميض.
  const [revealed, setRevealed] = useState(false);
  // اتحمّلت الصور؟ وخلصت حالة السيرفر؟ — الاتنين بيروحوا true مرة واحدة.
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const [statusSettled, setStatusSettled] = useState(false);
  // فيد واحد بسيط أول ما الكارت يظهر — ومش بيتكرر بعد كده.
  const fadeIn = useRef(new Animated.Value(0)).current;

  // بنقيس عرض الحاوية اللي الكاروسيل جواها بدل عرض النافذة: على الموبايل
  // الاتنين واحد، وعلى الويب التطبيق بيرسم في عمود أضيق من النافذة — فالقياس
  // من النافذة كان بيطلّع كاروسيل أضخم من العمود بمرات (وباين مقطوع).
  // العرض: من الأب لو بعته، وإلا بنقيسه من عرض الشاشة/العمود. قياس الحاوية
  // نفسها كان بيرجع عرض الكاروسيل (الحاوية بتتمدّد للولد) فمابيصلحش.
  // القياس بيقرا النافذة بنفسه، فمفيش اعتماد على dims.width هنا.
  const measuredWidth = useMemo(() => measureCarouselWidth(), []);
  const boxWidth = width && width > 0 ? width : measuredWidth;
  // نفس معيار createStyles بالظبط (أقل من ٣٦٠ نقطة = شاشة ضيقة) بس في نطاق
  // الكومبوننت عشان renderRemote يشوفه. قبل كده كان معرّف جوه createStyles
  // بس، والبادج كان بيستخدمه هنا فالشاشة كانت بتضرب ReferenceError (٢٧ ديسمبر).
  const compact = boxWidth > 0 && boxWidth < 360;
  const boxHeight = useMemo(() => carouselHeightFor(boxWidth), [boxWidth]);
  const styles = useMemo(
    () => createStyles(theme, mode, boxWidth, boxHeight),
    [theme, mode, boxWidth, boxHeight],
  );

  const carouselItems = useSelector((state: RootState) => state.carousel.data);
  // حالة تحميل شرائح الكاروسيل: طول ما هي "loading" بنفضل على اللودر — عشان
  // ما نبنيش بالشرائح المصمّمة وبعدين نستبدلها باللي من السيرفر (وده كان
  // بيعمل «القلبة»: كارت يطلع، يتغيّر، ويختفي).
  const carouselStatus = useSelector((state: RootState) => state.carousel.status);
  // محتوى التحديثات: منه بنعرف الموسم الحالي (رقمه ومعرّفه) من غير أي رقم محروق.
  const feedRows = useSelector((state: RootState) => (state?.hokFeed?.data ?? []) as FeedRow[]);
  const seasonNumber = useMemo(() => readSeasonNumber(feedRows), [feedRows]);
  const seasonId = useMemo(() => readSeasonId(feedRows, seasonNumber), [feedRows, seasonNumber]);

  const slides = useMemo<Slide[]>(() => {
    const now = new Date();
    const remoteItems = carouselItems.filter((item) => {
      if (!item.is_active) return false;

      if (item.start_date && new Date(item.start_date) > now) {
        return false;
      }

      if (item.end_date && new Date(item.end_date) < now) {
        return false;
      }

      return true;
    });

    // بنعرض شرائح الجدول بس لما تكون متألّفة بالمحرر الجديد (فيها سطور نص أو
    // زرار). صفوف قديمة من غير الحقول دي بتسيب الشرائح المصمّمة زي ما هي،
    // عشان الرئيسية متبوظش وهي لسه بتتظبط.
    const authoredRows = remoteItems.filter((item) => (item.design_version ?? 0) >= 1);
    const remoteSlides = SHOW_REMOTE_CAROUSEL
      ? authoredRows
          // صف شاشة التحديثات القديم بيتشال: السلايد ده بقى بيتولّد في الكود
          // عشان رقم الموسم يتغيّر لوحده، والأرت بقى من غير نص محروق.
          .filter((item) => !isSeasonDestination(item))
          .map<Slide>((item) => ({ kind: "remote" as const, id: item.id, item }))
      : [];

    // نسخة سلايد الموسم بالعنوان والرقم الحاليين.
    const seasonCopy = (slide: BakedSlide): BakedSlide =>
      slide.season
        ? {
            ...slide,
            title:
              seasonNumber === null
                ? "استكشف تحديثات الموسم"
                : `استكشف تحديثات الموسم ${seasonNumber}`,
            subtitle: SEASON_SUBTITLE,
          }
        : slide;

    if (remoteSlides.length > 0) {
      // الشرائح المصمّمة اللي لسه في الكود (سلايد الموسم) بتترتب مع شرائح
      // الجدول بنفس الـpriority، فالترتيب بيفضل واحد مهما كان مصدر الشريحة.
      const designed = BAKED_SLIDES.filter((slide) => slide.season).map<Slide>((slide) =>
        seasonCopy(slide),
      );
      return [...remoteSlides, ...designed].sort((a, b) => priorityOf(b) - priorityOf(a));
    }

    return BAKED_SLIDES.map<Slide>((slide) => seasonCopy(slide));
  }, [carouselItems, seasonNumber]);

  const slideCount = slides.length;

  // صور كل الشرائح كمفتاح نصي: بيتغيّر بس لما شريحة أو صورتها تتغيّر فعلًا،
  // مش مع كل re-render (وإلا كان التحميل بيتعاد ويبان وميض).
  const artKey = slides
    .map((slide) =>
      slide.kind === "baked" ? `b:${slide.id}` : `r:${slide.id}:${slide.item.image_url}`,
    )
    .join("|");

  // تحميل الصور قبل التركيب: بنستنى كل صور الشرائح تتحمّل في الكاش (من غير
  // ما نعرضها)، وبعدها بنركّب الكاروسيل مرة واحدة بفيد. قبل كده كان الكارت
  // بيتركّب والصورة لسه بتنزل، فكانت تطلع وتختفي كذا مرة لحد ما تثبت.
  useEffect(() => {
    let alive = true;
    const sources = slides.map((slide) =>
      slide.kind === "baked" ? slide.image : { uri: slide.item.image_url },
    );

    const settle = () => {
      if (!alive) return;
      setImagesLoaded(true);
      Animated.timing(fadeIn, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.quad),
        // الأنيميشن الأصلي مش مدعوم على الويب.
        useNativeDriver: Platform.OS !== "web",
      }).start();
    };

    if (!sources.length) {
      settle();
      return () => {
        alive = false;
      };
    }

    // بنحمّل ونفكّ الصور في كاش الديسك قبل أي رسم. `loadAsync` بترجّع بعد ما
    // الصورة تتحمّل وتتفكّ، فمفيش لحظة «كارت فاضي» بعد اللودر.
    Promise.allSettled(
      sources.map((source) =>
        ExpoImage.loadAsync(source as Parameters<typeof ExpoImage.loadAsync>[0]),
      ),
    ).then(settle);

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artKey]);

  // The dots must describe the page that is actually showing, so they are
  // derived from the carousel's own position instead of from a snap callback
  // that can land late. All three sources feed one normalised
  // index: with `loop` the carousel reports indices in its virtual space, so
  // the modulo is what keeps the reading inside 1..slideCount.
  const applyIndex = useCallback(
    (raw: number) => {
      if (!slideCount || typeof raw !== "number" || Number.isNaN(raw)) return;
      const next = ((Math.round(raw) % slideCount) + slideCount) % slideCount;
      setActiveIndex((prev) => (prev === next ? prev : next));
    },
    [slideCount],
  );

  // Belt and braces: read the pager's own current index on a short tick, so the
  // reading still follows an autoplay step whose callbacks were swallowed.
  useEffect(() => {
    if (slideCount < 2) return;
    const id = setInterval(() => {
      const instance = carouselRef.current;
      if (instance && typeof instance.getCurrentIndex === "function") {
        applyIndex(instance.getCurrentIndex());
      }
    }, 250);
    return () => clearInterval(id);
  }, [slideCount, applyIndex]);

  const handlePress = async (slide: Slide) => {
    try {
      if (slide.kind === "baked") {
        // سلايد الموسم بيفتح التحديثات مفلترة على نفس الموسم اللي على السلايد.
        if (slide.season) {
          if (seasonId) navigation.navigate(slide.target, { seasonId });
          else navigation.navigate(slide.target);
          return;
        }
        navigation.navigate(slide.target);
        return;
      }

      const item = slide.item;

      if (item.action_type === "navigate" && item.action_value) {
        // الوجهة بتيجي من DestinationPicker بالشكل `Route` أو `Route?key=value`.
        const destination = resolveDestination(item.action_value);
        if (destination) {
          if (destination.params) navigation.navigate(destination.route, destination.params);
          else navigation.navigate(destination.route);
        }
        return;
      }

      if (item.action_type === "url" && item.action_value) {
        await Linking.openURL(item.action_value);
        return;
      }
    } catch {}
  };

  // حالة السيرفر: بتستقر أول ما تخرج من loading/idle، وماتنزلش تاني. لو
  // الستور مابيعملش fetch أصلًا (idle) بنعتبرها مستقرة بعد لحظة قصيرة.
  useEffect(() => {
    if (carouselStatus !== "loading" && carouselStatus !== "idle") {
      setStatusSettled(true);
      return;
    }
    const timer = setTimeout(() => setStatusSettled(true), 1500);
    return () => clearTimeout(timer);
  }, [carouselStatus]);

  // الكشف: مرة واحدة، مابيرجعش false أبدًا.
  //
  // في شرائح موجودة (من الكاش المحلي أو من الستور) بنكشف **فورًا** من غير ما
  // نستنى تحميل الصور: الشريحة والصور بقت محلية، والانتظار كان بيخلّي كل فتحة
  // تبدأ بلودر بيلف (شكوى طارق ٢٧ ديسمبر). الصور بتظهر وهي بتترسم
  // (ImageWithFallback بيقرا الملف المحلي الأول)، والتحديث من الشبكة بيحصل في
  // الخلفية من غير ما يوقف الرسم.
  //
  // اللودر بيفضل للحالة الوحيدة اللي مفيش فيها حاجة نعرضها: أول تثبيت أو كاش
  // فاضي — بنستنى الصور والسيرفر.
  useEffect(() => {
    if (revealed) return;
    const reveal = () =>
      Animated.timing(fadeIn, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== "web",
      }).start();
    if (slides.length > 0) {
      setRevealed(true);
      reveal();
      return;
    }
    if (!imagesLoaded || !statusSettled) return;
    setRevealed(true);
    reveal();
  }, [imagesLoaded, statusSettled, revealed, fadeIn, slides.length]);

  // مفيش شرائح خالص؟ بنفضل على اللودر لحد ما الحالة تستقر، وبعد كده منعرضش
  // حاجة. (الرجوع null قبل الكشف كان بيشيل اللودر من الشجرة ويرجّعه.)
  if (slides.length === 0 && revealed) {
    return null;
  }

  // بوابة الجاهزية: الكاروسيل مايتركّبش غير لما صور الشرائح تكون خلصت تحميل.
  // قبل كده كان بيتركّب فاضي والصورة بتنزل بعده — فالمستخدم كان بيشوف الكارت
  // فاضي ثم الصورة تطلع وتختفي لحد ما تثبت. دلوقتي اللوجو واللودر قاعدين في
  // مكان الكارت بالظبط، وبعدين الكارت بيظهر مرة واحدة بفيد.
  // الكاروسيل مايتعرضش غير لما الصور تتحمّل والسيرفر يخلص. اللودر قاعد فوق
  // المكان في كل الحالات، ومابيتشالش من الشجرة غير مرة واحدة في الآخر.
  if (!revealed) {
    return (
      <View style={styles.wrapper}>
        <View style={[styles.card, styles.artLoader]}>
          <AppLoader visible mode="inline" />
        </View>
      </View>
    );
  }

  // الكارت نفسه مش زرار: التنقل بقى على الزرار اللي جوه السلايد بس،
  // عشان الضغط على أي حتة في الصورة ميعملش تنقل.
  const renderBaked = (slide: BakedSlide) => (
    <View style={styles.card}>
      <ExpoImage
        source={slide.image}
        style={styles.image}
        // contain مش cover: البوكس بنسبة الأرت بالظبط، فالصورة بتطلع كاملة
        // ومفيش أي قص حتى لو الفرق بكسل واحد بسبب التقريب.
        contentFit="contain"
        cachePolicy="memory-disk"
        // الفيد بيحصل مرة واحدة على مستوى الكارت (Animated)، مش على الصورة —
        // ترانزيشن الصورة لوحده كان بيرسم لحظة فاضية قبل ما يبان.
        transition={0}
      />

      {slide.title ? (
        <>
          {/* سكريم خفيف من ناحية النص (جهة النص في RTL): عمق للنص بس، مش غطا للأرت. */}
          <LinearGradient
            pointerEvents="none"
            colors={theme.scrimArtText}
            locations={[0, 0.3, 0.42, 0.5, 0.58, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 0 }}
            style={styles.bakedScrim}
          />
          <View
            style={[
              styles.bakedText,
              slide.textSide === "left" ? styles.bakedTextLeft : styles.bakedTextRight,
            ]}
          >
            {slide.season ? (
              // عنوان الموسم بتدرّج الدهبي: نفس لون التصميم، وبيتغيّر رقمه من الداتا.
              <GradientText
                colors={theme.titleGradientOnImage}
                numberOfLines={2}
                style={[styles.bakedTitle, styles.seasonTitle, styles.copyShadow]}
              >
                {slide.title}
              </GradientText>
            ) : (
              <Text numberOfLines={2} style={[styles.bakedTitle, styles.copyShadow]}>
                {slide.title}
              </Text>
            )}
            {slide.subtitle ? (
              <Text numberOfLines={2} style={[styles.seasonSubtitle, styles.copyShadow]}>
                {slide.subtitle}
              </Text>
            ) : null}
            {slide.bullets?.map((line) => (
              <View key={line} style={styles.bakedBulletRow}>
                <Text numberOfLines={1} style={[styles.bakedBullet, styles.copyShadow]}>
                  {line}
                </Text>
                <View style={styles.bakedBulletDot} />
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Pressable
        onPress={() => handlePress(slide)}
        accessibilityRole="button"
        accessibilityLabel={slide.cta}
        style={styles.bakedCtaHit}
      >
        <LinearGradient
          colors={theme.ctaGradientOnImage}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.bakedCta}
        >
          <Text style={styles.bakedCtaText}>{slide.cta}</Text>
          <Ionicons
            name="chevron-back"
            size={12}
            color={theme.onPrimaryFill}
            style={styles.bakedCtaArrow}
          />
        </LinearGradient>
      </Pressable>
    </View>
  );

  // نفس تصميم الشرائح المعتمدة بالظبط، بس بمحتوى من الجدول: العنوان، سطور
  // النص، السكريم الخفيف، والزرار بيتحط على الصورة بالنسبة اللي الأدمن اختارها.
  // الكارت نفسه مش زرار — التنقل على الزرار لوحده.
  const renderRemote = (item: CarouselItem) => {
    const subtitle = (item.subtitle ?? "").trim();
    const title = (item.title ?? "").trim();
    // السطور اللي بيكرر فيها العنوان الفرعي بيتشالوا: «حصرية لموسم 17» كانت
    // بتظهر مرتين (سطر تحت العنوان + بوليت) — شكوى طارق ٢٧ ديسمبر.
    const norm = (v: string) => v.trim().replace(/\s+/g, " ");
    const bullets = (item.bullets ?? [])
      .map((line) => (line ?? "").trim())
      .filter((line) => line.length > 0 && (!subtitle || norm(line) !== norm(subtitle)))
      // سقف للسطور: أكتر من ٤ بيدخل تحت الزرار.
      .slice(0, 4);
    // الشرائح المعتمدة فنّها فيه النص محروق جوه الصورة. لو الصف مفيهوش أي نص
    // خالص (عنوان/عنوان فرعي/سطور)، معناها إن الصورة هي الشريحة الكاملة —
    // فمنعرضش سكريم ولا نص فوقها. قبل كده الشرط كان «مفيش سطور» بس، فأي
    // شريحة الأدمن كتب لها عنوان من غير سطور كانت بتطلع صورة فاضية
    // (شكوى طارق ٢٧ ديسمبر).
    const hasText = Boolean(title || subtitle || bullets.length);
    return (
      <View style={styles.card}>
        <ImageWithFallback uri={item.image_url} style={styles.image} />

        {hasText ? (
          <LinearGradient
            pointerEvents="none"
            colors={theme.scrimArtText}
            locations={[0, 0.3, 0.42, 0.5, 0.58, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 0 }}
            style={styles.bakedScrim}
          />
        ) : null}

        {hasText ? (
          // نفس مكان النص بتاع باقي الشرائح (يمين الكارت، فوق شريط الزرار) —
          // مش طاير في نص الصورة. المقاسات بتكبر مع عرض الكارت زي سلايد الموسم.
          <View style={[styles.bakedText, styles.bakedTextRight, styles.remoteText]}>
            {/* البادج جوه بلوك النص مش فوقه: على الشاشات الضيقة كان بيقع على
                العنوان نفسه لما النص كبر. */}
            {item.badge_text && !compact ? (
              <View style={styles.remoteBadge}>
                <Text style={styles.badgeText}>{decodeUnicodeEscapes(item.badge_text)}</Text>
              </View>
            ) : null}
            {title ? (
              <GradientText
                colors={theme.titleGradientOnImage}
                numberOfLines={2}
                style={[styles.bakedTitle, styles.remoteTitle]}
              >
                {decodeUnicodeEscapes(title)}
              </GradientText>
            ) : null}
            {/* العنوان الفرعي بين العنوان والسطور — كان مكتوب في فورم الأدمن
                ومش بيتعرض في الكارت خالص (شكوى طارق ٢٧ ديسمبر). */}
            {subtitle ? (
              <Text numberOfLines={2} style={[styles.remoteSubtitle, styles.copyShadow]}>
                {decodeUnicodeEscapes(subtitle)}
              </Text>
            ) : null}
            {bullets.map((line) => (
              <View key={line} style={styles.bakedBulletRow}>
                {/* النقطة الأول في الشجرة: مع row-reverse بتقع على اليمين
                    قبل النص، زي سطور باقي الشرائح العربية. */}
                <View style={styles.bakedBulletDot} />
                <Text numberOfLines={1} style={[styles.remoteBullet, styles.copyShadow]}>
                  {decodeUnicodeEscapes(line)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {item.button_text && item.action_type !== "none" ? (
          <Pressable
            onPress={() => handlePress({ kind: "remote", id: item.id, item })}
            accessibilityRole="button"
            accessibilityLabel={decodeUnicodeEscapes(item.button_text)}
            // مكان واحد مشترك لكل الشرائح: نفس المسافة من تحت ونفس الحشو
            // الأفقي. قبل كده الشرائح اللي من الجدول كانت بتاخد top/left
            // بالنسبة المئوية من الصف، فالزرار كان بيقف على ارتفاع مختلف في
            // كل شريحة (طلب طارق ٢٧ ديسمبر).
            style={styles.bakedCtaHit}
          >
            <LinearGradient
              colors={theme.ctaGradientOnImage}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.bakedCta}
            >
              <Text style={styles.bakedCtaText}>{decodeUnicodeEscapes(item.button_text)}</Text>
              <Ionicons
                name="chevron-back"
                size={12}
                color={theme.onPrimaryFill}
                style={styles.bakedCtaArrow}
              />
            </LinearGradient>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.wrapper}>
      <Animated.View style={{ opacity: fadeIn }}>
        <Carousel
          ref={carouselRef}
          loop
          autoPlay
          autoPlayInterval={5000}
          scrollAnimationDuration={900}
          width={boxWidth}
          height={boxHeight}
          data={slides}
          pagingEnabled
          snapEnabled
          onSnapToItem={applyIndex}
          onProgressChange={(_offsetProgress, absoluteProgress) => applyIndex(absoluteProgress)}
          renderItem={({ item }) =>
            item.kind === "baked" ? renderBaked(item) : renderRemote(item.item)
          }
        />

        {/* الدوتس رجعت جوه حدود الكارت على الحد السفلي، مرفوعة ٨، وعلى خلفية
          غامقة شفافة بتغطي الدوتس بس (مش الصورة كلها) عشان تبان على الفن.
          absolute عشان الكارت ياخد المساحة اللي كانت الدوتس واخداها تحته. */}
        <View style={styles.dotsOverlay} pointerEvents="none">
          <View style={styles.dotsPill}>
            {slides.map((slide, index) => (
              <View
                key={slide.id}
                style={[
                  styles.dot,
                  index === activeIndex && styles.dotActive,
                  index === slides.length - 1 && styles.dotLast,
                ]}
              />
            ))}
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const createStyles = (
  theme: ThemeColors,
  mode: "light" | "dark",
  boxWidth: number,
  boxHeight: number,
) => {
  // شاشة ضيقة (أقل من 360 نقطة): الزرار والنص بينزلوا درجة.
  const compact = boxWidth > 0 && boxWidth < 360;
  return StyleSheet.create({
    wrapper: {
      alignItems: "center",
      marginBottom: SPACING.md,
      // الحاوية بتاخد عرض الأب كامل عشان القياس يبقى صح على الويب كمان.
      width: "100%",
    },

    card: {
      width: boxWidth,
      height: boxHeight,
      overflow: "hidden",
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: theme.goldRimStrong,
      backgroundColor: theme.surface,
      ...getSchemeShadows(mode).card,
    },

    // expo-image needs a real box: an absolutely positioned fill without
    // explicit dimensions leaves it at the file's natural size on web.
    image: {
      position: "absolute",
      top: 0,
      left: 0,
      // بالظبط قد الكارت (مش ناقص 2 للبوردر): لو نقصنا، نسبة الصورة تتغير
      // وcover يبدأ يقص منها حاجة. البوردر بيترسم فوق الحافة.
      width: boxWidth,
      height: boxHeight,
    },

    // --- designed slides: badge, CTA and pagination only ---

    bakedScrim: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      width: "100%",
    },

    bakedText: {
      position: "absolute",
      top: SPACING.sm,
      width: "60%",
      // النص بيبدأ من فوق وينزل — مش متوسّط رأسيًا: التوسيط كان بيطلّع
      // العنوان فوق حد الكارت ويقصّه لما المحتوى يطول (شكوى طارق ٢٧ ديسمبر).
      justifyContent: "flex-start",
      alignItems: "flex-end",
      // أي محتوى أطول من المساحة بيتقص جوه البلوك، مش بره الكارت.
      overflow: "hidden",
    },

    // ناحية النص: الافتراضي يمين (زي ما كان)، وسلايد الموسم نصّه على الشمال
    // لأن الأرت بيحط الكاركتر على اليمين.
    bakedTextRight: {
      right: SPACING.md,
      // على الشاشات الضيقة بنحجز شريط الزرار تحت (ارتفاع الزرار + مسافة) عشان
      // آخر سطر في الوصف مايدخلش تحت «استكشف الآن». على ٣٦٠+ مفيش تغيير.
      bottom: boxWidth < 360 ? 54 : SPACING.sm,
    },

    // على الشمال النص بيبدأ من فوق: زرار «استكشف الآن» قاعد تحت على الشمال،
    // فلو النص اتوسّط كان السطر التحتاني دخل تحت الزرار.
    bakedTextLeft: {
      left: "5%",
      top: 8,
      // نفس الحجز على الشاشات الضيقة: النص بيقف فوق شريط الزرار.
      ...(boxWidth < 360 ? { bottom: 54 } : null),
    },

    // لودر الكاروسيل: نفس مقاس الكارت، فاللوجو واللودر قاعدين في مكان
    // الصورة بالظبط ومفيش أي قفزة لما الصورة تظهر.
    artLoader: {
      alignItems: "center",
      justifyContent: "center",
    },

    // عنوان سلايد الموسم: خط التطبيق (Tajawal bold) بمقاس بيتناسب مع عرض
    // الكارت، والتدرّج الدهبي بيجي من GradientText.
    seasonTitle: {
      fontSize: Math.round(Math.min(23, Math.max(14, boxWidth * 0.058))),
      lineHeight: Math.round(Math.min(32, Math.max(20, boxWidth * 0.081))),
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 2,
    },

    seasonSubtitle: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: Math.round(Math.min(12.5, Math.max(9.5, boxWidth * 0.031))),
      lineHeight: Math.round(Math.min(18, Math.max(14, boxWidth * 0.046))),
      color: theme.onImage,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 3,
    },

    // بلوك نص الشريحة اللي من الجدول: نفس محاذاة الشرائح المصمّمة.
    remoteText: { alignItems: "flex-end", gap: 2 },
    remoteBadge: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 2,
      marginBottom: 4,
    },
    remoteTitle: {
      fontSize: Math.round(Math.min(23, Math.max(compact ? 12.5 : 14, boxWidth * 0.058))),
      lineHeight: Math.round(Math.min(32, Math.max(compact ? 18 : 20, boxWidth * 0.081))),
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 2,
    },
    // العنوان الفرعي: بين العنوان والسطور، أفتح من العنوان وبخط الوسط.
    // نفس مقياس سطور الشرائح المصممة (بس من غير نقطة).
    remoteSubtitle: {
      fontSize: Math.round(Math.min(14, Math.max(compact ? 9.5 : 10.5, boxWidth * 0.036))),
      lineHeight: Math.round(Math.min(21, Math.max(compact ? 13.5 : 15, boxWidth * 0.052))),
      color: theme.onImage,
      opacity: 0.88,
      textAlign: "right",
      writingDirection: "rtl",
      fontFamily: APP_FONT.medium,
      marginBottom: 2,
    },
    remoteBullet: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: Math.round(Math.min(13.5, Math.max(compact ? 9 : 10, boxWidth * 0.034))),
      lineHeight: Math.round(Math.min(20, Math.max(compact ? 13 : 15, boxWidth * 0.05))),
      color: theme.onImage,
      textAlign: "right",
      writingDirection: "rtl",
      fontFamily: APP_FONT.semibold,
    },

    bakedTitle: {
      ...SECTION_TYPE.head,
      color: theme.onImage,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 4,
    },

    bakedBulletRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-end",
    },

    bakedBullet: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: TYPE.label,
      lineHeight: 17,
      color: theme.onImage,
      textAlign: "right",
      writingDirection: "rtl",
    },

    // ظل خفيف تحت نص الشرائح اللي فوق الأرت — بيمسك الحالة القصوى على أفتح
    // بكسل في الصورة من غير ما نغمّق السكريم أكتر.
    copyShadow: {
      textShadowColor: "rgba(0,0,0,0.45)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 6,
    },

    bakedBulletDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      marginLeft: 6,
      backgroundColor: theme.primaryFill,
    },

    // الزرار في الشرائح اللي من الجدول: مكانه من الأدمن، وركنه الأعلى الشمال.
    remoteCtaHit: {
      position: "absolute",
    },

    bakedCtaHit: {
      position: "absolute",
      left: SPACING.lg,
      // نفس مسافة الدوتس من تحت السلايد بالظبط (dotsOverlay.bottom = 8)،
      // فالمسافة السفلية واحدة في السلايدات التلاتة (طلب طارق ٢٣ ديسمبر).
      bottom: 8,
      borderRadius: RADIUS.pill,
    },

    bakedCta: {
      // زرار الشريحة: صف أفقي واحد (نص + سهم) بيتمركز رأسيًا بالـalignItems،
      // مش سهم بـposition:absolute بارتفاع ثابت. قبل كده السهم كان top:9 مطلق
      // وصندوق سطر النص (lineHeight: 22) أطول من الخط، فالنص كان بيبان أعلى
      // من السهم بحوالي 2px (ملاحظة طارق ٢٧ ديسمبر).
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: compact ? 26 : 30,
      paddingHorizontal: compact ? 10 : 12,
      borderRadius: RADIUS.pill,
    },

    bakedCtaText: {
      ...TYPOGRAPHY.button,
      ...(compact ? { fontSize: 11.5 } : null),
      // ارتفاع سطر قريب من الخط نفسه بدل 22: صندوق السطر الأطول هو اللي كان
      // بيرفع مركز النص عن مركز السهم. includeFontPadding: false بيشيل
      // المسافة الزايدة اللي أندرويد بيحطها فوق الخط.
      lineHeight: compact ? 15 : 17,
      includeFontPadding: false,
      textAlignVertical: "center",
      color: theme.onPrimaryFill,
    },

    // السهم بقى عنصر عادي جوه الصف — مفيش position ولا top ثابت يتصادم مع
    // مقاس الزرار المضغوط.
    bakedCtaArrow: {
      marginTop: 0,
    },

    // الدوتس بقت تحت الكاروسيل بره الصورة: مكانها جوه الكارت كان بيتصادم
    // مع زرار الشريحة ومع النص المحروق في الفن المعتمد.
    // الطبقة اللي بتثبت الدوتس على الحد السفلي جوه الكارت، في نص العرض.
    dotsOverlay: {
      position: "absolute",
      // رجعوا على اليمين زي الأصل (كان اتظبط إنهم في النص وده مش المطلوب).
      right: 12,
      bottom: 8,
      alignItems: "flex-end",
      justifyContent: "flex-end",
    },

    // الخلفية الغامقة الشفافة: pill حوالين الدوتس بس.
    dotsPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      // مسافة موحّدة بين الدوتس — gap بتشتغل مع تغيّر عرض الدوت النشط،
      // بعكس الـmargin اللي كان بيخلي النشط لازق في اللي جنبه.
      gap: 7,
      // ١٢ حوالين الدوتس (كان ٨): مساحة كويسة على الجنبتين.
      paddingHorizontal: 12,
      // بادينج رأسي ٣ بدل ٥: الـ pill يفضل رفيع فما يوصلش لآخر سطر في الفن.
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.glass,
    },

    // (النسخة القديمة: الدوتس تحت الكارت) — مسيبة عشان الرجوع بسطر واحد.
    dotsRow: {
      marginTop: 8,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
    },

    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: theme.paperVeil,
    },

    // مفيش هامش على آخر دوت خلاص — المسافة بقت من gap على الـpill.
    dotLast: {},

    dotActive: {
      width: 14,
      backgroundColor: theme.selectedFill,
    },

    // --- remote carousel rows from the database keep the original treatment ---
    overlay: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: "68%",
    },

    badge: {
      position: "absolute",
      top: SPACING.md,
      right: SPACING.md,
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.md,
      paddingVertical: 4,
    },

    badgeText: {
      ...TYPOGRAPHY.badge,
      color: theme.onPrimaryFill,
    },

    content: {
      position: "absolute",
      bottom: SPACING.lg,
      left: SPACING.lg,
      right: SPACING.lg,
    },

    title: {
      ...TYPOGRAPHY.h4,
      color: theme.onImage,
    },

    subtitle: {
      ...TYPOGRAPHY.caption,
      color: theme.onImage,
      opacity: 0.9,
      marginTop: 4,
    },

    button: {
      alignSelf: "flex-start",
      marginTop: SPACING.sm,
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: RADIUS.pill,
    },

    buttonText: {
      ...TYPOGRAPHY.button,
      color: theme.onPrimaryFill,
    },
  });
};
