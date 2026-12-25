import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import AppLogo from "./AppLogo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OFFLINE_HEADER_INSET_RATIO, isOfflineBarVisible, subscribeOfflineBar } from "../../lib/offlineBarState";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";

import GradientText from "./GradientText";
import {
  SPACING,
  RADIUS,
  ICON_SIZE,
  HEADER,
  MIN_TOUCH_TARGET,
  BORDER,
  headerTopBreathing,
} from "../../theme/layout";

// The branded home header (logo + wordmark + tagline) keeps its own dark
// background in both themes, so the gradient wordmark and the tagline stay
// readable on the cream light background. Other screens keep the themed bar.

interface CustomHeaderProps {
  title?: string;

  /**
   * قديم: كان بيظهر سطر تحت العنوان. اتشال بقرار طارق — العنوان لوحده في كل
   * الشاشات. البروب لسه موجود عشان الشاشات اللي بتبعته ماتكسرش.
   */
  subtitle?: string;

  canGoBack?: boolean;
  /** بديل لـgoBack في المودالات (البيكرز): بيقفل الشيت بدل ما يرجع في الستاك. */
  onBack?: () => void;
  /** جرس الإشعارات: بيظهر في الهيدر الرئيسي بس (شاشة التابات). */
  showNotifications?: boolean;
  notificationUnread?: boolean;
  onNotificationPress?: () => void;

  showSearch?: boolean;
  isSearchActive?: boolean;
  onSearchPress?: () => void;

  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightIconPress?: () => void;

  /** حاجة تتعلق على شمال سطر العنوان (بادج عدّاد مثلًا). */
  leftSlot?: React.ReactNode;

  /** شاشة عايزة الهيدر يلزق في أعلى الشاشة: من غير مساحة التنفس اللي فوقه. */
  flush?: boolean;
}

/** مسافة زيادة فوق هيدر الرئيسية فقط (مش على باقي الشاشات). */
const HOME_HEADER_TOP_SPACE = 10;

/**
 * مساحة تنفس تحت شريط الحالة — محسوبة من ارتفاع الشاشة، مش رقم ثابت:
 * شاشة طويلة (≥ ٧٨٠) بتاخد ١٢px، والقصيرة ٦px. نفس القيمة على كل شاشة
 * لأنها جوه الهيدر الموحّد، فمفيش شاشة بتفرق عن التانية.
 */
const TALL_SCREEN_MIN_HEIGHT = 780;
const HEADER_TOP_BREATHING_TALL = 12;
const HEADER_TOP_BREATHING_SHORT = 6;

export default function CustomHeader({
  title,

  canGoBack = false,
  onBack,

  showSearch = false,
  isSearchActive = false,
  onSearchPress,

  rightIcon,
  onRightIconPress,
  leftSlot,
  flush = false,
}: CustomHeaderProps) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const breathing = flush ? 0 : headerTopBreathing(windowHeight);
  // لما شريط «لا يوجد اتصال» يظهر، هو بيحجز مساحة شريط الحالة — فالهيدر بياخد
  // ٣٠٪ منها بس بدل ما يحسبها تاني (وده اللي كان بيعمل الفراغ الكبير).
  const [offlineBar, setOfflineBar] = React.useState(isOfflineBarVisible());
  React.useEffect(() => subscribeOfflineBar(setOfflineBar), []);
  const topPad =
    Math.round(insets.top * (offlineBar ? OFFLINE_HEADER_INSET_RATIO : 1)) + breathing;

  const { theme } = useTheme();

  // The wordmark and the tagline are theme-aware: cream and white on the dark
  // bar, deep gold and dark ink on the light one. The bar itself stays the
  // theme's navbar colour.
  const wordmarkLeft = theme.wordmarkGradient;
  const wordmarkRight = theme.wordmarkGradientStrong;
  const taglineColor = theme.headerTagline;

  const styles = useMemo(() => createStyles(theme), [theme]);

  // هيدر واحد لكل الشاشات اللي ليها عنوان: سهم الرجوع على أقصى اليمين،
  // والعنوان جنبه على الشمال بمسافة صغيرة، من غير سطر تحت العنوان.
  // أي subtitle بيتجاهل عن قصد — القرار إن العنوان يبقى لوحده في كل التطبيق.
  if (title) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.navbar,
            paddingTop: topPad,
            height: HEADER.height + topPad,
            borderBottomWidth: BORDER.hairline,
            borderBottomColor: theme.goldHairline,
          },
        ]}
      >
        <View
          style={{
            flex: 1,
            flexDirection: "row-reverse",
            alignItems: "center",
            justifyContent: "flex-start",
            // المسافة بين سهم الرجوع والعنوان كانت واسعة؛ بقت صفر والسهم نفسه
            // أضيق شوية (اللمس لسه ٣٦+ بالـhitSlop).
            gap: 0,
            paddingHorizontal: 12,
          }}
        >
          {canGoBack ? (
            <TouchableOpacity
              style={{
                width: 28,
                height: MIN_TOUCH_TARGET,
                marginRight: 0,
                alignItems: "center",
                justifyContent: "center",
              }}
              onPress={() => (onBack ? onBack() : navigation.goBack())}
              accessibilityRole="button"
              accessibilityLabel="رجوع"
            >
              <Ionicons name="chevron-forward" size={26} color={theme.primaryFill} />
            </TouchableOpacity>
          ) : null}
          <Text style={styles.pageTitle} numberOfLines={2}>
            {title}
          </Text>
          {leftSlot ? (
            <>
              <View style={{ flex: 1 }} />
              {leftSlot}
            </>
          ) : null}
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
          // الرئيسية: مسافة زيادة فوق الهيدر (على ويب مفيش شريط حالة، فكان
          // لازق في الحد) — بتحرّك الهيدر وكل المحتوى اللي تحته لتحت.
          paddingTop: topPad + (title ? 0 : HOME_HEADER_TOP_SPACE),
          // الهيدر من غير عنوان (الرئيسية) كان +18 فوق ارتفاع المحتوى،
          // فالفراغ تحته كان كبير؛ بقى +9 (نصه).
          height: (title ? HEADER.height : HEADER.height + 9) + topPad + (title ? 0 : HOME_HEADER_TOP_SPACE),
        },
        title ? null : { shadowOpacity: 0, elevation: 0, borderBottomWidth: 0 },
      ]}
    >
      <View
        style={[
          styles.contentContainer,
          // هيدر من غير عنوان وليه سهم رجوع: الصف ده كان row عادي فالسهم
          // بيقع على أقصى الشمال، وأول ما العنوان يوصل ويتحوّل للهيدر اللي
          // فوق بيطير على اليمين. عكس الصف بيثبّته يمين من أول فريم.
          canGoBack ? { flexDirection: "row-reverse" } : null,
        ]}
      >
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
              <Ionicons name="chevron-forward" size={28} color={theme.primaryFill} />
            </TouchableOpacity>
          ) : null}
        </View>
        {/* Center */}
        <View
          style={[
            styles.titleContainer,
            {
              flexDirection: "row-reverse",
              alignItems: "center",
              justifyContent: "flex-start",
              gap: 10,
            },
          ]}
        >
          {/* من غير أي إطار حول اللوجو: الحلقة كانت بتظهر كحد زيادة على الشعار
              في الوضعين (٢٣ ديسمبر). الحجم ٥٨ بدل ٥٢ عشان يبان أوضح جنب كتلة
              الاسم، والقص على الدايرة موجود جوه AppLogo نفسه. */}
          {!title ? <AppLogo size={58} /> : null}
          <View style={{ alignItems: title ? "flex-start" : "flex-end", marginTop: -8 }}>
            {!title ? (
              <View
                style={{ flexDirection: "row", direction: "ltr", alignItems: "center", gap: 0 }}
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
              <Text style={styles.title} numberOfLines={2}>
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
                أول مجتمع عربي لـ هوك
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
      flexShrink: 1,
      fontFamily: APP_FONT.bold,
      fontSize: 20,
      lineHeight: 28,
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
