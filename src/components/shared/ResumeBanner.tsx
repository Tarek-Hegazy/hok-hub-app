// src/components/shared/ResumeBanner.tsx
//
// شريط رفيع بيطلع لما المستخدم يرجع للتطبيق بعد ما كان في الخلفية: بيقول إننا
// بنعيد الاتصال وبنسحب الداتا من تاني، وبعدها بيختفي لوحده. نفس لغة الخط
// الذهبي الرفيع بتاعة OfflineAppBar.

import React, { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";

export default function ResumeBanner({ visible }: { visible: boolean }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: visible ? 180 : 240,
      useNativeDriver: true,
    }).start();
  }, [anim, visible]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.bar,
        {
          top: insets.top,
          backgroundColor: theme.surface,
          borderBottomColor: theme.primary,
          opacity: anim,
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) },
          ],
        },
      ]}
    >
      <ActivityIndicator size="small" color={theme.primary} />
      <Text style={[styles.text, { color: theme.textPrimary, fontFamily: APP_FONT.medium }]}>
        جاري إعادة الاتصال…
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 50,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
  },
  text: {
    fontSize: 13,
    writingDirection: "rtl",
  },
});
