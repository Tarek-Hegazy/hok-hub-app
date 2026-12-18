// src/components/shared/ReconnectToast.tsx
//
// مستمع الشبكة الوحيد على مستوى التطبيق:
// - لما النت يرجع بعد ما كان مقطوع: توست «النت رجع».
// - وكل اللي فشل بسبب الأوفلاين بيتنادى تاني تلقائيًا (بدون reload).
//
// الشاشات اللي بتحمّل داتا بنفسها بتسجّل في reconnectBus، والستور بيتحدّث هنا
// للـslices اللي بقت فاضية أو فشلت.

import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { emitReconnect } from "../../lib/reconnectBus";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import type { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import { fetchProfile } from "../../store/slices/profileSlice";
import { fetchActiveEvents } from "../../store/slices/eventsSlice";

const VISIBLE_MS = 2500;

export default function ReconnectToast() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const isConnected = useNetworkStatus();
  const dispatch = useDispatch<AppDispatch>();

  const previous = useRef<boolean | null>(isConnected);
  const [visible, setVisible] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const wasOffline = previous.current === false;
    previous.current = isConnected;
    if (!wasOffline || isConnected !== true) return;

    // النت رجع: نطمّن المستخدم، ونعيد اللي فشل.
    setVisible(true);
    Animated.timing(anim, { toValue: 1, duration: 220, useNativeDriver: true }).start();

    emitReconnect();

    const state = (dispatch as unknown as { getState?: () => RootState }).getState?.();
    if (state) {
      void dispatch(fetchHeroes(state.heroes.lastSync));
      void dispatch(fetchActiveEvents());
      const user = state.auth.session?.user;
      if (user) void dispatch(fetchProfile({ user, lastSync: null }));
    }

    const timer = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() =>
        setVisible(false),
      );
    }, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [isConnected, dispatch, anim]);

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.container,
        { bottom: insets.bottom + 96, opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] },
      ]}
    >
      <Ionicons name="checkmark-circle-outline" size={18} color={theme.primary} />
      <Text style={styles.text}>النت رجع</Text>
    </Animated.View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      position: "absolute",
      alignSelf: "center",
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.xs,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs + 2,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      zIndex: 60,
    },
    text: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
  });
