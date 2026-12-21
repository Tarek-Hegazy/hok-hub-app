import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Linking,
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
import { TYPOGRAPHY, SECTION_TYPE, TYPE } from "../../theme/typography";
import { SPACING, RADIUS } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";

import ImageWithFallback from "../shared/ImageWithFallback";
import GradientText from "../shared/GradientText";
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

// The three designed slides ship as finished artwork: the hero art and the
// Arabic headline are baked into the image, so the card only draws the badge,
// the CTA and the pagination on top. Their colours come from the artwork
// tokens, which are the same in both modes because they sit on the picture
// rather than on the app surface.

// الكاروسيل بقى بيقرا من carousel_items: الأدمن بيرفع الصورة ويحط الزرار ومكانه.
// الشرائح المصمّمة اللي جوه الكود فضلت كـ fallback بس — لو مفيش ولا شريحة
// مفعّلة في الجدول، الرئيسية بتعرضهم زي ما هي عشان مفيش حاجة تبوظ.
const SHOW_REMOTE_CAROUSEL = true;

const BAKED_SLIDES = [
  {
    id: "community",
    image: require("../../assets/images/carousel/slide3_community.webp"),
    badge: "المجتمع",
    cta: "انضم للمجتمع",
    target: "Community",
    // سلايد المجتمع: الصورة بس + الزرار. مفيش أي نص من الكود فوقها،
    // والأرت نفسه مفيهوش نص محروق.
  },
  {
    id: "season-updates",
    image: require("../../assets/images/carousel/slide1_updates.webp"),
    badge: "موسم 16",
    cta: "استكشف الآن",
    target: "Updates",
  },
  {
    id: "hero-voting",
    image: require("../../assets/images/carousel/slide2_vote.webp"),
    badge: "تصويت الأبطال",
    cta: "صوّت الآن",
    target: "HeroRanking",
  },
];

type BakedSlide = {
  kind: "baked";
  id: string;
  image: ImageSourcePropType;
  badge: string;
  cta: string;
  target: string;
  /** When set, the slide draws its own copy instead of relying on baked text. */
  title?: string;
  bullets?: string[];
};

type RemoteSlide = { kind: "remote"; id: string; item: CarouselItem };

type Slide = BakedSlide | RemoteSlide;

export default function FeaturedCarousel({ width }: { width?: number } = {}) {
  // الوجهات جاية من الداتا كنص (action_value)، فبنوصّف اللي بنستخدمه بس.
  const navigation = useNavigation<{ navigate: (name: string, params?: object) => void }>();
  const { theme, mode } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const carouselRef = useRef<ICarouselInstance | null>(null);

  // بنقيس عرض الحاوية اللي الكاروسيل جواها بدل عرض النافذة: على الموبايل
  // الاتنين واحد، وعلى الويب التطبيق بيرسم في عمود أضيق من النافذة — فالقياس
  // من النافذة كان بيطلّع كاروسيل أضخم من العمود بمرات (وباين مقطوع).
  // العرض: من الأب لو بعته، وإلا بنقيسه من عرض الشاشة/العمود. قياس الحاوية
  // نفسها كان بيرجع عرض الكاروسيل (الحاوية بتتمدّد للولد) فمابيصلحش.
  // القياس بيقرا النافذة بنفسه، فمفيش اعتماد على dims.width هنا.
  const measuredWidth = useMemo(() => measureCarouselWidth(), []);
  const boxWidth = width && width > 0 ? width : measuredWidth;
  const boxHeight = useMemo(() => carouselHeightFor(boxWidth), [boxWidth]);
  const styles = useMemo(
    () => createStyles(theme, mode, boxWidth, boxHeight),
    [theme, mode, boxWidth, boxHeight],
  );

  const carouselItems = useSelector((state: RootState) => state.carousel.data);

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
      ? authoredRows.map<Slide>((item) => ({ kind: "remote" as const, id: item.id, item }))
      : [];

    if (remoteSlides.length > 0) return remoteSlides;

    return BAKED_SLIDES.map<Slide>((slide) => ({ kind: "baked", ...slide }));
  }, [carouselItems]);

  const slideCount = slides.length;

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

  if (slides.length === 0) {
    return null;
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
      />

      {slide.title ? (
        <>
          {/* سكريم خفيف من اليمين (جهة النص في RTL): عمق للنص بس، مش غطا للأرت. */}
          <LinearGradient
            pointerEvents="none"
            colors={theme.scrimArtText}
            locations={[0, 0.3, 0.42, 0.5, 0.58, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 0 }}
            style={styles.bakedScrim}
          />
          <View style={styles.bakedText}>
            <Text numberOfLines={2} style={[styles.bakedTitle, styles.copyShadow]}>
              {slide.title}
            </Text>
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
    const bullets = (item.bullets ?? []).filter((line) => !!line && line.trim().length > 0);
    // الشرائح المعتمدة فنّها فيه النص محروق جوه الصورة. لو الصف مفيهوش سطور
    // نص من الداتا، معناها إن الصورة هي الشريحة الكاملة — فمنعرضش سكريم ولا
    // عنوان ولا زرار فوقها، عشان مايبقاش فيه نص مكرر.
    const artOnly = bullets.length === 0;
    const buttonX = typeof item.button_x === "number" ? item.button_x : 4;
    const buttonY = typeof item.button_y === "number" ? item.button_y : 77;
    return (
      <View style={styles.card}>
        <ImageWithFallback uri={item.image_url} style={styles.image} />

        {!artOnly ? (
          <LinearGradient
            pointerEvents="none"
            colors={theme.scrimArtText}
            locations={[0, 0.3, 0.42, 0.5, 0.58, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 0 }}
            style={styles.bakedScrim}
          />
        ) : null}

        {!artOnly && item.badge_text ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{decodeUnicodeEscapes(item.badge_text)}</Text>
          </View>
        ) : null}

        {!artOnly ? (
          <View style={styles.bakedText}>
            {item.title ? (
              <GradientText colors={theme.titleGradientOnImage} style={styles.bakedTitle}>
                {decodeUnicodeEscapes(item.title)}
              </GradientText>
            ) : null}
            {bullets.map((line) => (
              <View key={line} style={styles.bakedBulletRow}>
                <Text numberOfLines={1} style={[styles.bakedBullet, styles.copyShadow]}>
                  {decodeUnicodeEscapes(line)}
                </Text>
                <View style={styles.bakedBulletDot} />
              </View>
            ))}
          </View>
        ) : null}

        {item.button_text && item.action_type !== "none" ? (
          <Pressable
            onPress={() => handlePress({ kind: "remote", id: item.id, item })}
            accessibilityRole="button"
            accessibilityLabel={decodeUnicodeEscapes(item.button_text)}
            style={[
              styles.remoteCtaHit,
              artOnly ? { left: 12, bottom: 16 } : { left: `${buttonX}%`, top: `${buttonY}%` },
            ]}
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
    </View>
  );
}

const createStyles = (
  theme: ThemeColors,
  mode: "light" | "dark",
  boxWidth: number,
  boxHeight: number,
) =>
  StyleSheet.create({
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
      bottom: SPACING.sm,
      right: SPACING.md,
      width: "60%",
      justifyContent: "center",
      alignItems: "flex-end",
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
      bottom: 20,
      borderRadius: RADIUS.pill,
    },

    bakedCta: {
      // زرار الشريحة: بادينج للنص بس (كان أوسع من اللازم)، والارتفاع على قد
      // السطر + مسافة صغيرة.
      minHeight: 30,
      justifyContent: "center",
      paddingVertical: 4,
      paddingLeft: 24,
      paddingRight: 12,
      borderRadius: RADIUS.pill,
    },

    bakedCtaText: {
      ...TYPOGRAPHY.button,
      color: theme.onPrimaryFill,
    },

    bakedCtaArrow: {
      position: "absolute",
      left: 9,
      top: 9,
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
      backgroundColor: theme.primaryFill,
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
