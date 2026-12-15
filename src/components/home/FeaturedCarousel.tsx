import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Linking,
  Image,
} from "react-native";
import Carousel from "react-native-reanimated-carousel";
import { useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";

import { RootState } from "../../store/store";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { SPACING, RADIUS } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";

import ImageWithFallback from "../shared/ImageWithFallback";
import { LinearGradient } from "expo-linear-gradient";
import GradientText from "../shared/GradientText";
import { decodeUnicodeEscapes } from "../heroes/heroData";

const { width } = Dimensions.get("window");

const CAROUSEL_WIDTH = width - 30;
const CAROUSEL_HEIGHT = 160;

export default function FeaturedCarousel() {
  const navigation = useNavigation<any>();
  const { theme, mode } = useTheme();

  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  const carouselItems = useSelector((state: RootState) => state.carousel.data);
  const heroThumbnail = useSelector((state: RootState) => state.heroes.data[0]?.image_url || state.heroes.data[0]?.full_image_url || "");

  const activeItems = useMemo(() => {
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
      {
        id: "season-updates-banner",
        created_at: "",
        updated_at: "",
        title: "تحديثات الموسم 16",
        subtitle: "تعديلات الأبطال وبطاقات الميتا",
        image_url: "",
        image_source: require("../../assets/images/cards/season.jpg"),
        action_type: "navigate" as const,
        action_value: "Updates",
        badge_text: "الموسم 16",
        button_text: "استكشف الآن",
        priority: Number.MAX_SAFE_INTEGER,
        start_date: null,
        end_date: null,
        is_active: true,
      },
      {
        id: "hero-voting-banner",
        created_at: "",
        updated_at: "",
        title: "صوّت لأفضل بطل",
        subtitle: "اختر أبطال المراكز الأولى",
        image_url: heroThumbnail,
        action_type: "navigate" as const,
        action_value: "HeroRanking",
        badge_text: "تصويت الأبطال",
        button_text: "صوّت الآن",
        priority: Number.MAX_SAFE_INTEGER,
        start_date: null,
        end_date: null,
        is_active: true,
      },
      ...remoteItems,
    ];
  }, [carouselItems, heroThumbnail]);

  const handlePress = async (item: any) => {
    try {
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

  if (activeItems.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      <Carousel
        loop
        autoPlay
        autoPlayInterval={5000}
        scrollAnimationDuration={900}
        width={CAROUSEL_WIDTH}
        height={CAROUSEL_HEIGHT}
        data={activeItems}
        pagingEnabled
        snapEnabled
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.card}
            onPress={() => handlePress(item)}
          >
            {(item as any).image_source ? <Image source={(item as any).image_source} style={styles.image} resizeMode="cover" /> : <ImageWithFallback uri={item.image_url} style={styles.image} />}

            <View style={styles.overlay} />

            {item.badge_text ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{decodeUnicodeEscapes(item.badge_text)}</Text>
              </View>
            ) : null}

            <View style={styles.content}>
              {item.title ? (
                <GradientText colors={["#FFF3D6", "#E8C47A", "#CC9C53"]} style={styles.title}>{decodeUnicodeEscapes(item.title)}</GradientText>
              ) : null}

              {item.subtitle ? (
                <Text numberOfLines={2} style={styles.subtitle}>
                  {decodeUnicodeEscapes(item.subtitle)}
                </Text>
              ) : null}

              {item.button_text && item.action_type !== "none" ? (
                <LinearGradient colors={["#FFE3A3", "#CC9C53", "#8F642C"]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.button}>
                  <Text style={styles.buttonText}>{decodeUnicodeEscapes(item.button_text)}</Text>
                </LinearGradient>
              ) : null}
            </View>
          </TouchableOpacity>
        )}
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

    image: {
      ...StyleSheet.absoluteFillObject,
    },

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
