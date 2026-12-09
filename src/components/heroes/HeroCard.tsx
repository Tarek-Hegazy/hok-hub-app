import React, { useMemo } from "react";
import {
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ImageBackground,
  Image,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Hero } from "../../store/slices/heroesSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { SHADOWS } from "../../theme/shadows";
import { getRoleLabels, localizedText } from "./heroData";

interface Props {
  hero: Hero;
  onPress: () => void;
}

const ROLE_ICONS: Record<string, any> = {
  Assassin: require("../../assets/icons/roles/assassin.png"),
  Fighter: require("../../assets/icons/roles/fighter.png"),
  Mage: require("../../assets/icons/roles/mage.png"),
  Marksman: require("../../assets/icons/roles/marksman.png"),
  Tank: require("../../assets/icons/roles/tank.png"),
  Support: require("../../assets/icons/roles/support.png"),
};

const LANE_ICONS: Record<string, any> = {
  Jungling: require("../../assets/icons/lanes/jungle.png"),
  Roaming: require("../../assets/icons/lanes/roamer.png"),
  "Clash Lane": require("../../assets/icons/lanes/clash.png"),
  "Farm Lane": require("../../assets/icons/lanes/farm.png"),
  "Mid Lane": require("../../assets/icons/lanes/mid.png"),
};

const { width } = Dimensions.get("window");

const PADDING = 15;
const GAP = 10;
const NUM_COLUMNS = 3;

const cardWidth = (width - PADDING * 2 - GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

const cardHeight = cardWidth * 1.4;

export default function HeroCard({ hero, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      style={styles.container}
      onPress={onPress}
    >
      <ImageWithFallback
        uri={hero.full_image_url || hero.image_url}
        style={styles.image}
        contentFit="cover"
      />

      {/* Overlay */}
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.15)", "rgba(0,0,0,0.85)"]}
        style={styles.gradient}
      />

      {/* Roles + Lanes */}
      <View style={styles.topBadgesContainer}>
        <View style={styles.badgeColumn}>
          {getRoleLabels(hero.role).slice(0, 2).map((role, index) => (
            <View key={index} style={styles.badge}>
              <Image
                source={ROLE_ICONS[role.en || ""] || ROLE_ICONS.Assassin}
                style={styles.badgeIcon}
              />
            </View>
          ))}
        </View>

        {/* <View style={styles.badgeColumn}>
          {hero.lane?.slice(0, 2).map((lane, index) => (
            <View key={index} style={styles.badge}>
              <Image
                source={LANE_ICONS[lane.en] || LANE_ICONS.Jungling}
                style={styles.badgeIcon}
              />
            </View>
          ))}
        </View> */}
      </View>

      {/* Hero Name */}
      <ImageBackground
        source={require("../../assets/images/banner.png")}
        style={styles.nameBanner}
        resizeMode="stretch"
      >
        <Text style={styles.name} numberOfLines={2}>
          {localizedText(hero.name, "بطل")}
        </Text>
      </ImageBackground>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      width: cardWidth,
      height: cardHeight,

      marginBottom: 12,

      borderRadius: 14,
      overflow: "hidden",

      backgroundColor: theme.surfaceElevated,

      borderWidth: 1,
      borderColor: theme.border,

      ...SHADOWS.card,
    },

    image: {
      ...StyleSheet.absoluteFillObject,
      transform: [{ scale: 1.05 }],
    },

    gradient: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    },

    topBadgesContainer: {
      position: "absolute",

      top: 8,
      left: 5,
      right: 5,

      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },

    badgeColumn: {
      gap: 6,
    },

    badge: {
      width: 22,
      height: 22,

      borderRadius: 11,
      overflow: "hidden",
      backgroundColor: theme.badgeBackground,

      borderWidth: 1,
      borderColor: theme.primary,

      justifyContent: "center",
      alignItems: "center",
    },

    badgeIcon: {
      width: 14,
      height: 14,
      resizeMode: "contain",
    },

    nameBanner: {
      position: "absolute",

      left: 0,
      right: 0,
      bottom: 0,

      height: 62,

      justifyContent: "center",
      alignItems: "center",

      paddingHorizontal: 8,
    },

    name: {
      ...TYPOGRAPHY.caption,

      color: "#FFFFFF",

      textAlign: "center",
      writingDirection: "rtl",
      lineHeight: 19,

      paddingBottom: 4,

      textShadowColor: "rgba(0,0,0,0.9)",
      textShadowOffset: {
        width: 0,
        height: 1,
      },
      textShadowRadius: 4,
    },
  });
