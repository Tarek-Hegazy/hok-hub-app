import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";

import GradientText from "./GradientText";
import { APP_CONFIG } from "../../constants/app";
import { SPACING, RADIUS, ICON_SIZE, HEADER, MIN_TOUCH_TARGET } from "../../theme/layout";

// The branded home header (logo + wordmark + tagline) keeps its own dark
// background in both themes, so the gradient wordmark and the tagline stay
// readable on the cream light background. Other screens keep the themed bar.

interface CustomHeaderProps {
  title?: string;

  canGoBack?: boolean;

  showSearch?: boolean;
  isSearchActive?: boolean;
  onSearchPress?: () => void;

  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightIconPress?: () => void;
}

export default function CustomHeader({
  title,

  canGoBack = false,

  showSearch = false,
  isSearchActive = false,
  onSearchPress,

  rightIcon,
  onRightIconPress,
}: CustomHeaderProps) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const { theme, mode } = useTheme();

  // The wordmark and the tagline are theme-aware: cream and white on the dark
  // bar, deep gold and dark ink on the light one. The bar itself stays the
  // theme's navbar colour.
  const isDark = mode === "dark";
  const wordmarkLeft = isDark ? ["#F6F0E4", "#EAD9B8"] : ["#A97835", "#8F642C"];
  const wordmarkRight = isDark ? ["#E8C47A", "#CC9C53", "#9A6B2F"] : ["#8F642C", "#704A1D"];
  const taglineColor = isDark ? "#FFFFFF" : "#4A3A22";

  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.navbar,
          paddingTop: insets.top,
          height: (title ? HEADER.height : HEADER.height + 18) + insets.top,
        },
      ]}
    >
      <View style={styles.contentContainer}>
        {/* Left Side */}
        <View style={[styles.sideComponent, { width: canGoBack ? 56 : 8 }]}>
          {canGoBack ? (
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              onPress={() => navigation.goBack()}
            >
              <Ionicons
                name="chevron-forward"
                size={28}
                color={theme.primary}
              />
            </TouchableOpacity>
          ) : null}
        </View>
        {/* Center */}
        <View style={[styles.titleContainer, { flexDirection: "row-reverse", alignItems: "center", justifyContent: "flex-start", gap: 10 }]}>
          {!title ? (
            <Image source={require("../../assets/images/MobaLogo.png")} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: theme.primary }} />
          ) : null}
          <View style={{ alignItems: title ? "flex-start" : "flex-end", marginTop: -8 }}>
            {!title ? (
              <View style={{ flexDirection: "row", direction: "ltr", alignItems: "center", gap: 0 }}>
                <GradientText colors={wordmarkLeft} style={{ fontSize: 24, lineHeight: 28, fontFamily: APP_FONT.bold }}>HOK </GradientText>
                <GradientText colors={wordmarkRight} style={{ fontSize: 24, lineHeight: 28, fontFamily: APP_FONT.bold }}>Hub</GradientText>
                
              </View>
            ) : (
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
            )}
            {!title ? <Text style={{ color: taglineColor, fontSize: 11, marginTop: -4, lineHeight: 14, marginTop: 1, fontFamily: APP_FONT.semibold }}>أول مجتمع عربي لـ Honor of Kings</Text> : null}
          </View>
        </View>

        {/* Right Side */}

        <View style={[styles.sideComponent, { width: showSearch || rightIcon ? 56 : 8 }]}>
          {showSearch ? (
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              onPress={onSearchPress}
            >
              <Ionicons
                name={isSearchActive ? "close-outline" : "search-outline"}
                size={ICON_SIZE.lg}
                color={theme.primary}
              />
            </TouchableOpacity>
          ) : rightIcon ? (
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              onPress={onRightIconPress}
            >
              <Ionicons
                name={rightIcon}
                size={ICON_SIZE.lg}
                color={theme.primary}
              />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.navbar,

      borderBottomWidth: 0,
      borderBottomColor: theme.separator,

      shadowColor: "#000",
      shadowOpacity: 0.08,
      shadowRadius: 6,
      shadowOffset: {
        width: 0,
        height: 2,
      },

      elevation: 3,
    },

    contentContainer: {
      flex: 1,

      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",

      // paddingHorizontal: SPACING.sm,
    },

    sideComponent: {
      width: 8,
      alignItems: "center",
      justifyContent: "center",
    },

    placeholder: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
    },

    iconButton: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,

      borderRadius: RADIUS.pill,

      justifyContent: "center",
      alignItems: "center",
    },

    titleContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",

      paddingHorizontal: SPACING.sm,
    },

    title: {
      ...TYPOGRAPHY.h2,
      fontSize: 19,
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
    },
  });
