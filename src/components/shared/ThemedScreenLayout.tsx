// src/components/shared/ThemedScreenLayout.tsx
//
// الطبقة المشتركة الوحيدة للشريط الأرضي: edge-to-edge بيسيب شريط النظام
// (رجوع/هوم/الجيستشر) شفاف، فأي شاشة مالهاش تاب بار كان المحتوى بيبان من
// وراه — يعني الشريط من غير خلفية.
//
// الحل هنا مش طبقة فوق الستاك كـsibling: شاشات native-stack بتترسم في حاويات
// نيتف، والـView اللي بييجي بعد الـNavigator مش مضمون إنه يترسم فوقها (ده
// بالظبط اللي خلّى «استكشف المزيد» والتحديثات تفضل من غير خلفية). الـ
// screenLayout بيلف محتوى **كل** شاشة من جوه، فالطبقة دي مضمونة فوق المحتوى
// وتحته مباشرة، وبتمر مرة واحدة على كل شاشات الستاك.

import React, { useCallback } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../context/ThemeContext";
import ScreenErrorBoundary from "./ScreenErrorBoundary";

type ScreenLayoutArgs = { children: React.ReactNode };

export function useThemedScreenLayout() {
  const { theme, mode } = useTheme();
  const insets = useSafeAreaInsets();
  return useCallback(
    ({ children }: ScreenLayoutArgs) => (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <ScreenErrorBoundary dark={mode === "dark"}>{children}</ScreenErrorBoundary>
        {insets.bottom > 0 ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: insets.bottom,
              backgroundColor: theme.background,
            }}
          />
        ) : null}
      </View>
    ),
    [theme.background, insets.bottom, mode],
  );
}
