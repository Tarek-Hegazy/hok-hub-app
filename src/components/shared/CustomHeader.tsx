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

  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          height: (title ? HEADER.height : HEADER.height + 18) + insets.top,
        },
      ]}
    >
      <View style={styles.contentContainer}>
        {/* Left Side */}
        <View style={styles.sideComponent}>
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
          ) : (
            <View style={styles.placeholder} />
          )}
        </View>
        {/* Center */}
        <View style={[styles.titleContainer, { flexDirection: "row-reverse", alignItems: "center", justifyContent: "flex-start", gap: 6 }]}>
          {!title ? (
            <Image source={require("../../assets/images/MobaLogo.png")} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: theme.primary }} />
          ) : null}
          <View style={{ alignItems: "flex-end" }}>
            {!title ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <GradientText colors={["#F5D9A8", "#E0B36A", "#B8860B"]} style={{ fontSize: 24, fontFamily: APP_FONT.bold }}>HOK Hub</GradientText>
                
              </View>
            ) : (
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
            )}
            {!title ? <Text style={{ color: "#C9B48A", fontSize: 11, fontFamily: APP_FONT.semibold }}>أول مجتمع عربي لـ Honor of Kings</Text> : null}
          </View>
        </View>

        {/* Right Side */}

        <View style={styles.sideComponent}>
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
          ) : (
            <View style={styles.placeholder} />
          )}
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
