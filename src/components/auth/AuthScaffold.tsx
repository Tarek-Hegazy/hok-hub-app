// src/components/auth/AuthScaffold.tsx
//
// The frame both auth screens share: the gold wash at the top, the hex mark,
// the title over its line, the form column, and the note at the foot. Sizes
// follow the approved login and signup mockups.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Animated, Keyboard, LayoutChangeEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ScreenContainer from "../shared/ScreenContainer";
import AuthBackButton from "./AuthBackButton";
import AppLogo from "../shared/AppLogo";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  /** The quiet line under the switch link, e.g. the note under the login form. */
  footer?: string;
}

export default function AuthScaffold({ title, subtitle, children, footer }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // اللوجو والعنوان بيتطووا لما الكيبورد يفتح عشان الحقول تفضل ظاهرة،
  // وبيرجعوا بنفس النعومة لما يقفل. على الويب مفيش أحداث كيبورد فالشكل
  // بيفضل زي ما هو بالظبط.
  const collapse = useRef(new Animated.Value(0)).current;
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => {
      Animated.timing(collapse, {
        toValue: 1,
        duration: 180,
        useNativeDriver: false,
      }).start();
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      Animated.timing(collapse, {
        toValue: 0,
        duration: 180,
        useNativeDriver: false,
      }).start();
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [collapse]);

  const onHeaderLayout = (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    if (height > 0 && height !== headerHeight) setHeaderHeight(height);
  };

  const headerAnimatedStyle = {
    height:
      headerHeight > 0
        ? collapse.interpolate({ inputRange: [0, 1], outputRange: [headerHeight, 0] })
        : undefined,
    opacity: collapse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    overflow: "hidden" as const,
  };

  return (
    <ScreenContainer>
      <LinearGradient
        pointerEvents="none"
        colors={[theme.primarySoft, "transparent"]}
        locations={[0, 1]}
        style={styles.wash}
      />
      <AuthBackButton />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.body}>
            <Animated.View style={headerAnimatedStyle}>
              <View onLayout={onHeaderLayout}>
                <View style={styles.brand}>
                  <AppLogo size={76} />
                </View>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.subtitle}>{subtitle}</Text>
              </View>
            </Animated.View>
            <View style={styles.form}>{children}</View>
          </View>
          {!!footer && (
            <View style={styles.foot}>
              <Text style={styles.note}>{footer}</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

interface PrimaryProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  style?: object;
}

/** The gold gradient button both auth screens end on. */
export function AuthPrimaryButton({ label, onPress, loading, style }: PrimaryProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!loading }}
      style={[styles.primary, style]}
    >
      {loading
        ? <ActivityIndicator color={theme.onPrimaryFill} />
        : <Text style={styles.primaryText}>{label}</Text>}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
    flex: { flex: 1 },
    scrollContent: { flexGrow: 1 },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 340 },
  body: { flex: 1, justifyContent: "center", paddingHorizontal: 22 },
  brand: { alignItems: "center", justifyContent: "center" },
  brandLogo: { width: 76, height: 76, borderRadius: 38 },
  hexInner: { position: "absolute", alignItems: "center", justifyContent: "center", opacity: 0.35 },
  title: {
    marginTop: 18,
    textAlign: "center",
    fontFamily: APP_FONT.bold,
    fontSize: 26,
    lineHeight: 34,
    color: theme.textPrimary,
  },
  subtitle: {
    marginTop: 2,
    textAlign: "center",
    fontFamily: APP_FONT.medium,
    fontSize: 13,
    lineHeight: 20,
    color: theme.sectionSubtitle,
  },
  form: { marginTop: 26 },
  foot: { paddingHorizontal: 22, paddingBottom: 26, alignItems: "center" },
  note: {
    fontFamily: APP_FONT.medium,
    fontSize: 11,
    lineHeight: 18,
    color: theme.textMuted,
    textAlign: "center",
  },
  primary: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    // The settled filled-button treatment: the app gold itself in both modes,
    // with a dark label. A gradient ran to bronze in light mode.
    backgroundColor: theme.primaryFill,
    shadowColor: theme.primary,
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  primaryText: {
    fontFamily: APP_FONT.bold,
    fontSize: 15,
    lineHeight: 22,
    color: theme.onPrimaryFill,
  },
});
