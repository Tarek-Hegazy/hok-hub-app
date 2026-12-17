import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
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
import { TYPOGRAPHY } from "../../theme/typography";
import { SPACING, RADIUS } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";

import ImageWithFallback from "../shared/ImageWithFallback";
import GradientText from "../shared/GradientText";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import { resolveDestination } from "../../services/destinations";

const { width } = Dimensions.get("window");

const CAROUSEL_WIDTH = width - 30;
const CAROUSEL_HEIGHT = 148;
const CARD_INSET = (width - CAROUSEL_WIDTH) / 2;

// The three designed slides ship as finished artwork: the hero art and the
// Arabic headline are baked into the image, so the card only draws the badge,
// the CTA and the pagination on top. Their colours come from the artwork
// tokens, which are the same in both modes because they sit on the picture
// rather than on the app surface.

// The database carousel rows still load and are kept, but they no longer show:
// the carousel is exactly the three designed slides. Flip this to bring them back.
const SHOW_REMOTE_CAROUSEL = false;

// سلايد المجتمع بقت سلايد مصممة (نص حقيقي) بدل ما النص يبقى محروق جوه الصورة
// وحجمه صغير ومقطوع — شوف renderCommunity تحت.
const BAKED_SLIDES = [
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
};

type RemoteSlide = { kind: "remote"; id: string; item: CarouselItem };

// سلايد المجتمع: الصورة نفسها، بس النص نص حقيقي مقروء فوقها.
type CommunitySlide = { kind: "community"; id: string; target: string };

type Slide = BakedSlide | RemoteSlide | CommunitySlide;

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
      { kind: "community", id: "community", target: "Community" } as Slide,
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
      if (slide.kind === "baked" || slide.kind === "community") {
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

  const renderBaked = (slide: BakedSlide) => (
    <TouchableOpacity
      activeOpacity={0.9}
      style={styles.card}
      onPress={() => handlePress(slide)}
    >
      <ExpoImage
        source={slide.image}
        style={styles.image}
        contentFit="cover"
        cachePolicy="memory-disk"
      />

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
    </TouchableOpacity>
  );

  const renderCommunity = (slide: CommunitySlide) => (
    <TouchableOpacity
      activeOpacity={0.9}
      style={styles.card}
      onPress={() => void handlePress(slide)}
      accessibilityRole="button"
      accessibilityLabel="أول مجتمع عربي لـ Honor of Kings"
    >
      <ExpoImage
        source={require("../../assets/images/carousel/slide3_community.jpg")}
        style={styles.image}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <LinearGradient
        colors={theme.scrimHero}
        locations={[0, 0.42, 0.72, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.welcomeBody}>
        <Text style={styles.welcomeTitle} numberOfLines={2}>أول مجتمع عربي لـ Honor of Kings</Text>
        <Text style={styles.welcomeSub} numberOfLines={1}>أبطال، معدات، تحديثات وتصويت في مكان واحد.</Text>
      </View>
      <View style={styles.welcomeCta}>
        <Text style={styles.welcomeCtaText}>انضم للمجتمع</Text>
        <Ionicons name="chevron-back" size={12} color={theme.onPrimaryFill} />
      </View>
    </TouchableOpacity>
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
          item.kind === "baked"
            ? renderBaked(item)
            : item.kind === "community"
              ? renderCommunity(item)
              : renderRemote(item.item)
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
      width: CAROUSEL_WIDTH - 2,
      height: CAROUSEL_HEIGHT - 2,
    },

    welcomeCard: { justifyContent: "center" },
    welcomeBody: { paddingHorizontal: SPACING.lg, paddingBottom: 34, gap: 3, alignItems: "flex-end" },
    welcomeKicker: {
      fontFamily: TYPOGRAPHY.button.fontFamily,
      fontSize: 10.5,
      letterSpacing: 0.4,
      color: theme.primary,
      writingDirection: "rtl",
    },
    welcomeTitle: {
      fontFamily: TYPOGRAPHY.button.fontFamily,
      fontSize: 18,
      lineHeight: 24,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    welcomeSub: {
      fontFamily: TYPOGRAPHY.button.fontFamily,
      fontSize: 12,
      lineHeight: 18,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    welcomeCta: {
      position: "absolute",
      left: SPACING.lg,
      bottom: 12,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingVertical: 5,
      paddingHorizontal: 12,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    welcomeCtaText: { fontFamily: TYPOGRAPHY.button.fontFamily, fontSize: 12, color: theme.onPrimaryFill, writingDirection: "rtl" },

    // --- designed slides: badge, CTA and pagination only ---



    bakedCta: {
      position: "absolute",
      left: SPACING.lg,
      bottom: 26,
      paddingVertical: 6,
      paddingLeft: 32,
      paddingRight: 14,
      borderRadius: RADIUS.pill,
    },

    bakedCtaText: {
      ...TYPOGRAPHY.button,
      color: theme.onPrimaryFill,
    },

    bakedCtaArrow: {
      position: "absolute",
      left: 13,
      top: 11,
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
