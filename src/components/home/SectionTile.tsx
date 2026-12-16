// src/components/home/SectionTile.tsx
//
// One tile of the «استكشف الأقسام» grid: full-bleed artwork, a dark gradient
// under the copy so the title and subtitle always read at 390px, and the
// circular arrow button in the bottom-left corner.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  title: string;
  subtitle?: string;
  imageSource: any;
  onPress: () => void;
}

const TILE_ASPECT = 174 / 152;

export default function SectionTile({ title, subtitle, imageSource, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
      <Image source={imageSource} style={styles.image} resizeMode="cover" />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.92)"]}
        locations={[0.35, 0.72, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={styles.arrow}>
        <Text style={styles.arrowGlyph}>‹</Text>
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      flex: 1,
      aspectRatio: TILE_ASPECT,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "rgba(204,156,83,0.45)",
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
      paddingLeft: 34,
      paddingRight: 12,
      paddingBottom: 12,
      alignItems: "flex-end",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 15,
      color: "#F5D9A8",
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 9.5,
      color: "#E8DCC2",
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    arrow: {
      position: "absolute",
      left: 10,
      bottom: 14,
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: "rgba(204,156,83,0.6)",
      backgroundColor: "rgba(20,17,12,0.65)",
      alignItems: "center",
      justifyContent: "center",
    },
    arrowGlyph: {
      fontFamily: APP_FONT.bold,
      fontSize: 12,
      lineHeight: 14,
      marginTop: -2,
      color: "#E7C27A",
    },
  });
