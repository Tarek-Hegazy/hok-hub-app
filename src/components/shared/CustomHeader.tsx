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

  showNotifications?: boolean;
  notificationCount?: number;
  notificationUnread?: boolean;
  onNotificationPress?: () => void;
}

export default function CustomHeader({
  title,

  canGoBack = false,

  showSearch = false,
  isSearchActive = false,
  onSearchPress,

  rightIcon,
  onRightIconPress,

  showNotifications = false,
  notificationCount = 0,
  notificationUnread = false,
  onNotificationPress,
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
          height: HEADER.height + insets.top,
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
        <View style={[styles.titleContainer, { flexDirection: "row-reverse", alignItems: "center", justifyContent: "flex-start", gap: 8 }]}>
          {!title ? (
            <Image source={require("../../assets/images/MobaLogo.png")} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: theme.primary }} />
          ) : null}
          <View>
            {!title ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <GradientText colors={["#FFF3D6", "#E8C47A", "#CC9C53"]} style={{ fontSize: 26, fontFamily: APP_FONT.bold }}>HOK Hub</GradientText>
                <Image source={require("../../assets/images/icons/flash.png")} style={{ width: 22, height: 22 }} />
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
          ) : showNotifications ? (
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              onPress={onNotificationPress}
              accessibilityRole="button"
              accessibilityLabel="\u0627\u0644\u062a\u062d\u062f\u064a\u062b\u0627\u062a"
              accessibilityHint={notificationUnread ? "\u064a\u0648\u062c\u062f \u062a\u062d\u062f\u064a\u062b \u062c\u062f\u064a\u062f" : undefined}
            >
              <Image source={require("../../assets/images/icons/flash.png")} style={{ width: 30, height: 30, borderRadius: 15 }} />

              {notificationCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {notificationCount > 99 ? "99+" : notificationCount}
                  </Text>
                </View>
              )}
              {notificationUnread && notificationCount === 0 && (
                <View style={styles.notificationDot} />
              )}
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
      width: 56,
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

    notificationBadge: {
      position: "absolute",

      top: 0,
      right: 0,

      minWidth: 18,
      height: 18,

      borderRadius: 9,

      backgroundColor: theme.error,

      justifyContent: "center",
      alignItems: "center",

      paddingHorizontal: 4,
    },

    notificationBadgeText: {
      color: theme.onError,
      fontSize: 10,
      fontFamily: APP_FONT.bold,
    },
    notificationDot: {
      position: "absolute",
      top: 4,
      right: 5,
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 1.5,
      borderColor: theme.navbar,
      backgroundColor: theme.error,
    },
  });
