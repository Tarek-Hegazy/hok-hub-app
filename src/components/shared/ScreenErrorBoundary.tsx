// src/components/shared/ScreenErrorBoundary.tsx
//
// حاجز أخطاء لكل شاشة على حدة.
//
// ليه: أي خطأ في رسم شاشة كان بيطلع لفوق لحد حاجز التطبيق الكبير، واللي
// معناه إن الشجرة كلها بتتفكّ وتتبني من الأول — والمستخدم بيلاقي نفسه راجع
// لأول شاشة (الهوم) من غير ما يفهم ليه. الحاجز ده بيلف محتوى **الشاشة**
// (عن طريق screenLayout)، فالملاح يفضل زي ما هو، والخطأ يظهر في نفس الشاشة
// بزرار «حاول مرة أخرى» بدل ما يرميه بره.

import React, { Component, ReactNode } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

import { logAppError } from "../../lib/errorLog";
import { darkColors, lightColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { RADIUS } from "../../theme/layout";

interface Props {
  children: ReactNode;
  /** وضع الثيم الحالي — عشان شاشة الخطأ تطلع بنفس ألوان التطبيق. */
  dark: boolean;
  onRetry?: () => void;
}

interface State {
  error: Error | null;
}

export default class ScreenErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // الخطأ بيوصل سجل الأخطاء في السيرفر (app_errors) عشان يبقى معروف بالظبط
    // بدل التخمين — الاسم والرسالة والستاك واسم الشاشة وإصدار التطبيق.
    console.error("HOK Hub screen failed to render:", error, info.componentStack);
    void logAppError({
      errorType: "react",
      message: `${error?.name ?? "Error"}: ${error?.message ?? "unknown"}`,
      stack: error?.stack ?? null,
      componentStack: info?.componentStack ?? null,
    });
  }

  private retry = () => {
    this.setState({ error: null });
    this.props.onRetry?.();
  };

  render() {
    if (!this.state.error) return this.props.children;
    const theme = this.props.dark ? darkColors : lightColors;
    return (
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>الشاشة ما فتحتش</Text>
        <Text style={[styles.text, { color: theme.textSecondary }]}>
          حصل خطأ وده مش بسببك. حاول مرة أخرى، ولو كرر معاك ارجع خطوة وافتحها من الأول.
        </Text>
        <TouchableOpacity
          onPress={this.retry}
          accessibilityRole="button"
          style={[
            styles.button,
            { backgroundColor: theme.primaryFill, borderColor: theme.primary },
          ]}
        >
          <Text style={[styles.buttonText, { color: theme.onPrimaryFill }]}>حاول مرة أخرى</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 10,
  },
  title: { fontFamily: APP_FONT.bold, fontSize: 17, textAlign: "center" },
  text: {
    fontFamily: APP_FONT.regular,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    writingDirection: "rtl",
  },
  button: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  buttonText: { fontFamily: APP_FONT.bold, fontSize: 13 },
});
