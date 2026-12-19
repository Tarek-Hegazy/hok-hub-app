import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, I18nManager } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import AppLogo from "./AppLogo";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";

import GradientText from "./GradientText";
import { SPACING, RADIUS, ICON_SIZE, HEADER, MIN_TOUCH_TARGET, BORDER } from "../../theme/layout";

// The branded home header (logo + wordmark + tagline) keeps its own dark
// background in both themes, so the gradient wordmark and the tagline stay
// readable on the cream light background. Other screens keep the themed bar.

interface CustomHeaderProps {
  title?: string;

  /**
   * Stack-screen header variant from the approved mockups: back chevron on the
   * right, then the page title with its subtitle under it, packed right.
   * Supplying it opts the screen into that shape; screens without it keep the
   * centred title they have today.
   */
  subtitle?: string;

  canGoBack?: boolean;
  /** جرس الإشعارات: بيظهر في الهيدر الرئيسي بس (شاشة التابات). */
  showNotifications?: boolean;
  notificationUnread?: boolean;
  onNotificationPress?: () => void;

  showSearch?: boolean;
  isSearchActive?: boolean;
  onSearchPress?: () => void;

  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightIconPress?: () => void;
}

export default function CustomHeader({
  title,
  subtitle,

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

  // The wordmark and the tagline are theme-aware: cream and white on the dark
  // bar, deep gold and dark ink on the light one. The bar itself stays the
  // theme's navbar colour.
  const wordmarkLeft = theme.wordmarkGradient;
  const wordmarkRight = theme.wordmarkGradientStrong;
  const taglineColor = theme.headerTagline;

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (title && subtitle) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.navbar,
            paddingTop: insets.top,
            height: HEADER.large + insets.top,
            justifyContent: "flex-end",
            borderBottomWidth: BORDER.hairline,
            borderBottomColor: theme.goldHairline,
          },
        ]}
      >
        <View
          style={{
            flexDirection: I18nManager.isRTL ? "row-reverse" : "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 15,
            paddingBottom: 8,
          }}
        >
          <TouchableOpacity
            style={{ width: 26, height: 34, alignItems: "center", justifyContent: "center" }}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
          >
            <Ionicons name="chevron-forward" size={26} color={theme.primary} />
          </TouchableOpacity>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.pageTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.pageSub} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          // هيدر الرئيسية (من غير عنوان) بيلبس لون خلفية الشاشة بالظبط:
          // مفيش شريط ولا ظل ولا فاصل بينه وبين المحتوى في الوضعين.
          backgroundColor: title ? theme.navbar : theme.background,
          paddingTop: insets.top,
          height: (title ? HEADER.height : HEADER.height + 18) + insets.top,
        },
        title ? null : { shadowOpacity: 0, elevation: 0, borderBottomWidth: 0 },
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
              accessibilityRole="button"
              accessibilityLabel="رجوع"
            >
              <Ionicons name="chevron-forward" size={28} color={theme.primary} />
            </TouchableOpacity>
          ) : null}
        </View>
        {/* Center */}
        <View
          style={[
            styles.titleContainer,
            {
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "flex-start",
              gap: 10,
            },
          ]}
        >
          {!title ? (
            <AppLogo
              size={52}
              style={{ borderRadius: 26, borderWidth: 1.5, borderColor: theme.primary }}
            />
          ) : null}
          <View style={{ alignItems: title ? "flex-start" : "flex-end", marginTop: -8 }}>
            {!title ? (
              <View
                style={{ flexDirection: "row-reverse", direction: "ltr", alignItems: "center", gap: 0 }}
              >
                <GradientText
                  colors={wordmarkLeft}
                  style={{ fontSize: 24, lineHeight: 28, fontFamily: APP_FONT.bold }}
                >
                  HOK{" "}
                </GradientText>
                <GradientText
                  colors={wordmarkRight}
                  style={{ fontSize: 24, lineHeight: 28, fontFamily: APP_FONT.bold }}
                >
                  Hub
                </GradientText>
              </View>
            ) : (
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
            )}
            {!title ? (
              <Text
                style={{
                  color: taglineColor,
                  fontSize: 11,
                  lineHeight: 14,
                  marginTop: 1,
                  fontFamily: APP_FONT.semibold,
                }}
              >
                أول مجتمع عربي لـ Honor of Kings
              </Text>
            ) : null}
          </View>
        </View>

        {/* Right Side */}

        <View style={[styles.sideComponent, { width: showSearch || rightIcon ? 56 : 8 }]}>
          {showSearch ? (
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              onPress={onSearchPress}
              accessibilityRole="button"
              accessibilityLabel={isSearchActive ? "إغلاق البحث" : "بحث"}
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
              accessibilityRole="button"
              accessibilityLabel="إجراء"
            >
              <Ionicons name={rightIcon} size={ICON_SIZE.lg} color={theme.primary} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    pageTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 26,
      lineHeight: 34,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    pageSub: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12.5,
      lineHeight: 19,
      color: theme.sectionSubtitle,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 1,
    },
    container: {
      backgroundColor: theme.navbar,

      borderBottomWidth: 0,
      borderBottomColor: theme.separator,

      shadowColor: theme.shadowInk,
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

      flexDirection: "row-reverse",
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
