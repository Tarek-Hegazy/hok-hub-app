import React, { useMemo } from "react";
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

const { width } = Dimensions.get("window");

const CAROUSEL_WIDTH = width - 30;
const CAROUSEL_HEIGHT = 160;

// The three designed slides ship as finished artwork: the hero art and the
// Arabic headline are baked into the image, so the card only draws the badge
// and the CTA on top. Their colours are fixed because they sit on the artwork,
// not on the app surface, so they must not follow the light/dark theme.
const SLIDE_INK = "#1A1408";
const SLIDE_GOLD = "#CC9C53";
const SLIDE_CTA_STOPS: [string, string, string] = ["#FFE3A3", "#CC9C53", "#8F642C"];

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
  {
    id: "community",
    image: require("../../assets/images/carousel/slide3_community.jpg"),
    badge: "المجتمع",
    cta: "انضم للمجتمع",
    target: "Community",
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

type Slide = BakedSlide | RemoteSlide;

export default function FeaturedCarousel() {
  const navigation = useNavigation<any>();
  const { theme, mode } = useTheme();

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
      ...remoteItems.map<Slide>((item) => ({ kind: "remote", id: item.id, item })),
    ];
  }, [carouselItems]);

  const handlePress = async (slide: Slide) => {
    try {
      if (slide.kind === "baked") {
        navigation.navigate(slide.target);
        return;
      }

      const item = slide.item;

      if (item.action_type === "navigate" && item.action_value) {
        navigation.navigate(item.action_value);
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
      <ExpoImage source={slide.image} style={styles.image} contentFit="cover" cachePolicy="memory-disk" />

      <View style={styles.bakedBadge}>
        <Text style={styles.bakedBadgeText}>{slide.badge}</Text>
      </View>

      <LinearGradient
        colors={SLIDE_CTA_STOPS}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.bakedCta}
      >
        <Text style={styles.bakedCtaText}>{slide.cta}</Text>
        <Ionicons
          name="chevron-back"
          size={12}
          color={SLIDE_INK}
          style={styles.bakedCtaArrow}
        />
      </LinearGradient>
    </TouchableOpacity>
  );

  const renderRemote = (item: CarouselItem) => (
    <TouchableOpacity
      activeOpacity={0.9}
      style={styles.card}
      onPress={() => handlePress({ kind: "remote", id: item.id, item })}
    >
      <ImageWithFallback uri={item.image_url} style={styles.image} />

      <View style={styles.overlay} />

      {item.badge_text ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{decodeUnicodeEscapes(item.badge_text)}</Text>
        </View>
      ) : null}

      <View style={styles.content}>
        {item.title ? (
          <GradientText colors={["#FFF3D6", "#E8C47A", "#CC9C53"]} style={styles.title}>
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
            colors={["#FFE3A3", "#CC9C53", "#8F642C"]}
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
        loop
        autoPlay
        autoPlayInterval={5000}
        scrollAnimationDuration={900}
        width={CAROUSEL_WIDTH}
        height={CAROUSEL_HEIGHT}
        data={slides}
        pagingEnabled
        snapEnabled
        renderItem={({ item }) =>
          item.kind === "baked" ? renderBaked(item) : renderRemote(item.item)
        }
      />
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
      borderColor: "rgba(204,156,83,0.55)",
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

    // --- designed slides: badge and CTA only, positioned exactly as designed ---
    bakedBadge: {
      position: "absolute",
      top: SPACING.md,
      left: SPACING.md,
      backgroundColor: SLIDE_GOLD,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.md,
      paddingVertical: 4,
    },

    bakedBadgeText: {
      ...TYPOGRAPHY.badge,
      color: SLIDE_INK,
    },

    bakedCta: {
      position: "absolute",
      left: SPACING.lg,
      bottom: SPACING.lg,
      paddingVertical: 6,
      paddingLeft: 32,
      paddingRight: 14,
      borderRadius: RADIUS.pill,
    },

    bakedCtaText: {
      ...TYPOGRAPHY.button,
      color: SLIDE_INK,
    },

    bakedCtaArrow: {
      position: "absolute",
      left: 13,
      top: 11,
    },

    // --- remote carousel rows from the database keep the original treatment ---
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.55)",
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
