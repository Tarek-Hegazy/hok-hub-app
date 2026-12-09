import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import ImageWithFallback from "./ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { decodeUnicodeEscapes } from "../heroes/heroData";

const CARD_HEIGHT = 90;
const IMAGE_HEIGHT = CARD_HEIGHT * 1.5;

interface SectionCardProps {
  title: string;
  imageUri: string | null | undefined;
  onPress: () => void;
  index: number;
  scrollY: Animated.Value;
}

export default function SectionCard({
  title,
  imageUri,
  onPress,
  index,
  scrollY,
}: SectionCardProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const translateY = scrollY.interpolate({
    inputRange: [
      (index - 1) * (CARD_HEIGHT + 15),
      index * (CARD_HEIGHT + 15),
      (index + 1) * (CARD_HEIGHT + 15),
    ],
    outputRange: [-IMAGE_HEIGHT * 0.1, 0, IMAGE_HEIGHT * 0.1],
    extrapolate: "clamp",
  });

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <Animated.View
        style={[StyleSheet.absoluteFillObject, { transform: [{ translateY }] }]}
      >
        <ImageWithFallback
          uri={imageUri}
          style={styles.image}
          contentFit="cover"
        />
      </Animated.View>
      <View style={styles.overlay} />
      <Text style={styles.title} numberOfLines={2}>
        {decodeUnicodeEscapes(title)}
      </Text>
      <Ionicons name="chevron-back-outline" style={styles.arrowIcon} />
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      width: "100%",
      height: CARD_HEIGHT,
      borderRadius: 0, // 1. حواف شبه حادة
      overflow: "hidden",
      marginBottom: 15,
      flexDirection: "row", // تم التعديل
      alignItems: "center",
      paddingHorizontal: 20,
      backgroundColor: theme.surface,
      borderWidth: 1, // 2. إضافة إطار
      borderColor: theme.border, // 2. استخدام لون الإطار الرسمي
    },
    image: {
      width: "100%",
      height: IMAGE_HEIGHT,
    },
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.6)", // زيادة التعتيم قليلًا
    },
    title: {
      ...TYPOGRAPHY.h1,
      fontSize: 24,
      color: "#FFFFFF",
      flex: 1,
      textAlign: "right",
      writingDirection: "rtl",
      textShadowColor: "rgba(0, 0, 0, 0.75)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 4,
    },
    arrowIcon: {
      fontSize: 28,
      color: "#FFFFFF",
    },
  });
