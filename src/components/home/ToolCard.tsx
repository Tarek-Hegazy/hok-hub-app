// src/components/home/ToolCard.tsx
//
// One of the three tool cards under the sections grid: artwork, a dark wash
// under the copy, and the Arabic title on a single line.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, ImageSourcePropType } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  title: string;
  imageSource: ImageSourcePropType;
  onPress: () => void;
}

export default function ToolCard({ title, imageSource, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <Image source={imageSource} style={styles.image} resizeMode="cover" />
      <LinearGradient
        colors={theme.scrimDeep}
        locations={[0.42, 0.8, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {title}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      flex: 1,
      // 68 كان بيخلّي حرف العنوان يلزق في الحد السفلي ويبان مقصوص (الخط
      // العربي نازل تحت السطر). 76 بيسيب مساحة للنازل تحت النص.
      height: 76,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.goldRimStrong,
      overflow: "hidden",
      backgroundColor: theme.surface,
      justifyContent: "flex-end",
    },
    image: {
      position: "absolute",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
    },
    textWrap: {
      paddingHorizontal: 7,
      paddingBottom: 9,
      alignItems: "flex-end",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      // lineHeight صريح عشان صندوق السطر مايتقصّش مع overflow: hidden.
      lineHeight: 16,
      color: theme.onImageBright,
      textAlign: "right",
      writingDirection: "rtl",
      textShadowColor: theme.textShadowInk,
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 6,
    },
  });
