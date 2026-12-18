import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Dimensions,
  Linking,
} from "react-native";
import Carousel from "react-native-reanimated-carousel";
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

const CAROUSEL_WIDTH = width - 30;
// الأرت مقاسه 1074×444 (نسبة 2.4189:1). أي ارتفاع مش بنسبة الأرت بيقصّ منه:
// 148 كان بيقص 10% من الطول (وبيقطع آخر سطر)، و180 كان بيقص من العرض ويطلّع
// الكاركتر بره الإطار. فالارتفاع بيتحسب من نسبة الأرت نفسه — الصورة تبان كاملة
// زي الأصل على أي عرض شاشة، من غير قص ولا أشرطة فاضية.
const CAROUSEL_ART_RATIO = 1074 / 444;
const CAROUSEL_HEIGHT = Math.round(CAROUSEL_WIDTH / CAROUSEL_ART_RATIO);
const CARD_INSET = (width - CAROUSEL_WIDTH) / 2;

// The three designed slides ship as finished artwork: the hero art and the
// Arabic headline are baked into the image, so the card only draws the badge,
// the CTA and the pagination on top. Their colours come from the artwork
// tokens, which are the same in both modes because they sit on the picture
// rather than on the app surface.

// The database carousel rows still load and are kept, but they no longer show:
// the carousel is exactly the three designed slides. Flip this to bring them back.
const SHOW_REMOTE_CAROUSEL = false;

const BAKED_SLIDES = [
  {
    id: "community",
    image: require("../../assets/images/carousel/slide3_community.jpg"),
    badge: "المجتمع",
    cta: "انضم للمجتمع",
    target: "Community",
    // نص السلايد محروق في الأرت بخط صغير، فبيتغطى بسكريم قوي والنص بيتكتب
    // من الكود بخط أكبر — الصورة نفسها زي ما هي ومفيش قص.
    title: "أول مجتمع عربي لـ Honor of Kings",
    bullets: [
      "أدلة الأبطال والمهارات",
      "بيلدات وتعاويذ محدثة مع كل موسم",
      "تصويت وتصنيف الأبطال",
      "بطولات ومجتمع للاعبين",
    ],
  },
  {
    id: "season-updates",
    image: require("../../assets/images/carousel/slide1_updates.jpg"),
    badge: "موسم 16",
    cta: "استكشف الآن",
    target: "Updates",
  },
  {
    id: "hero-voting",
    image: require("../../assets/images/carousel/slide2_vote.jpg"),
    badge: "تصويت الأبطال",
    cta: "صوّت الآن",
    target: "HeroRanking",
  },
];

type BakedSlide = {
  kind: "baked";
  id: string;
  image: any;
  badge: string;
  cta: string;
  target: string;
  /** When set, the slide draws its own copy instead of relying on baked text. */
  title?: string;
  bullets?: string[];
};

type RemoteSlide = { kind: "remote"; id: string; item: CarouselItem };

type Slide = BakedSlide | RemoteSlide;

export default function FeaturedCarousel() {
  const navigation = useNavigation<any>();
  const { theme, mode } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const carouselRef = useRef<any>(null);

  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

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

    return [
      ...BAKED_SLIDES.map<Slide>((slide) => ({ kind: "baked", ...slide })),
      ...(SHOW_REMOTE_CAROUSEL
        ? remoteItems.map<Slide>((item) => ({ kind: "remote", id: item.id, item }))
        : []),
    ];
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
    [slideCount]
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
          if (destination.params) navigation.navigate(destination.route, destination.params as never);
          else navigation.navigate(destination.route);
        }
        return;
      }

      if (item.action_type === "url" && item.action_value) {
        await Linking.openURL(item.action_value);
        return;
      }
    } catch (error) {
      console.log("Carousel Action Error:", error);
    }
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
            locations={[0, 0.30, 0.42, 0.50, 0.58, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 0 }}
            style={styles.bakedScrim}
          />
          <View style={styles.bakedText}>
            <Text numberOfLines={2} style={styles.bakedTitle}>
              {slide.title}
            </Text>
            {slide.bullets?.map((line) => (
              <View key={line} style={styles.bakedBulletRow}>
                <Text numberOfLines={1} style={styles.bakedBullet}>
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

  const renderRemote = (item: CarouselItem) => (
    <TouchableOpacity
      activeOpacity={0.9}
      style={styles.card}
      onPress={() => handlePress({ kind: "remote", id: item.id, item })}
    >
      <ImageWithFallback uri={item.image_url} style={styles.image} />

      {/* A bottom-anchored scrim, not a flat wash: the art stays visible in the
          upper half and only the strip under the headline darkens. */}
      <LinearGradient
        pointerEvents="none"
        colors={theme.scrimHero}
        locations={[0, 0.46, 0.74, 1]}
        style={styles.overlay}
      />

      {item.badge_text ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{decodeUnicodeEscapes(item.badge_text)}</Text>
        </View>
      ) : null}

      <View style={styles.content}>
        {item.title ? (
          <GradientText colors={theme.titleGradientOnImage} style={styles.title}>
            {decodeUnicodeEscapes(item.title)}
          </GradientText>
        ) : null}

        {item.subtitle ? (
          <Text numberOfLines={2} style={styles.subtitle}>
            {decodeUnicodeEscapes(item.subtitle)}
          </Text>
        ) : null}

        {item.button_text && item.action_type !== "none" ? (
          <LinearGradient
            colors={theme.ctaGradientOnImage}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>{decodeUnicodeEscapes(item.button_text)}</Text>
          </LinearGradient>
        ) : null}
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.wrapper}>
      <Carousel
        ref={carouselRef}
        loop
        autoPlay
        autoPlayInterval={5000}
        scrollAnimationDuration={900}
        width={CAROUSEL_WIDTH}
        height={CAROUSEL_HEIGHT}
        data={slides}
        pagingEnabled
        snapEnabled
        onSnapToItem={applyIndex}
        onProgressChange={(_offsetProgress, absoluteProgress) =>
          applyIndex(absoluteProgress)
        }
        renderItem={({ item }) =>
          item.kind === "baked" ? renderBaked(item) : renderRemote(item.item)
        }
      />

      <View style={styles.dotsRow} pointerEvents="none">
        {slides.map((slide, index) => (
          <View
            key={slide.id}
            style={[styles.dot, index === activeIndex && styles.dotActive]}
          />
        ))}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    wrapper: {
      alignItems: "center",
      marginBottom: SPACING.md,
    },

    card: {
      width: CAROUSEL_WIDTH,
      height: CAROUSEL_HEIGHT,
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
      width: CAROUSEL_WIDTH,
      height: CAROUSEL_HEIGHT,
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
      flexDirection: "row",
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

    bakedBulletDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      marginLeft: 6,
      backgroundColor: theme.primaryFill,
    },



    bakedCtaHit: {
      position: "absolute",
      left: SPACING.lg,
      bottom: 20,
      borderRadius: RADIUS.pill,
    },

    bakedCta: {
      minHeight: 36,
      justifyContent: "center",
      paddingVertical: 6,
      paddingLeft: 32,
      paddingRight: 16,
      borderRadius: RADIUS.pill,
    },

    bakedCtaText: {
      ...TYPOGRAPHY.button,
      color: theme.onPrimaryFill,
    },

    bakedCtaArrow: {
      position: "absolute",
      left: 13,
      top: 12,
    },

    dotsRow: {
      position: "absolute",
      bottom: 12,
      left: CARD_INSET + SPACING.lg,
      flexDirection: "row",
      alignItems: "center",
    },

    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      marginRight: 4,
      backgroundColor: theme.paperVeil,
    },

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
      backgroundColor: theme.primary,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.md,
      paddingVertical: 4,
    },

    badgeText: {
      ...TYPOGRAPHY.badge,
      color: theme.onPrimary,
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
      color: theme.onPrimary,
    },
  });
