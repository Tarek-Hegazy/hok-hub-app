// src/components/home/ToolCard.tsx
//
// One of the three tool cards under the sections grid: artwork, a dark wash
// under the copy, and the Arabic title on a single line.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  title: string;
  imageSource: any;
  onPress: () => void;
}

export default function ToolCard({ title, imageSource, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
      <Image source={imageSource} style={styles.image} resizeMode="cover" />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.72)", "rgba(0,0,0,0.96)"]}
        locations={[0.2, 0.58, 1]}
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
      height: 108,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "rgba(204,156,83,0.5)",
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
      paddingBottom: 10,
      alignItems: "flex-end",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      color: "#FDF0D2",
      textAlign: "right",
      writingDirection: "rtl",
      textShadowColor: "rgba(0,0,0,0.9)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 6,
    },
  });
