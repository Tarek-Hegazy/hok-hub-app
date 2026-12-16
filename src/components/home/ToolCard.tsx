// src/components/home/ToolCard.tsx
//
// One of the three tool cards under the sections grid: artwork, a dark wash
// under the copy, the Arabic title and its latin caption.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  title: string;
  caption: string;
  imageSource: any;
  onPress: () => void;
}

export default function ToolCard({ title, caption, imageSource, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
      <Image source={imageSource} style={styles.image} resizeMode="cover" />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.6)", "rgba(0,0,0,0.93)"]}
        locations={[0.25, 0.66, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.caption} numberOfLines={1}>
          {caption}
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
      paddingHorizontal: 8,
      paddingBottom: 9,
      alignItems: "flex-end",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 11.5,
      color: "#F5D9A8",
      textAlign: "right",
      writingDirection: "rtl",
    },
    caption: {
      fontFamily: APP_FONT.semibold,
      fontSize: 7,
      letterSpacing: 0.9,
      color: "#C8AA78",
      textAlign: "right",
      marginTop: 2,
    },
  });
