// src/components/shared/ReconnectToast.tsx
//
// مستمع الشبكة الوحيد على مستوى التطبيق:
// - لما النت يرجع بعد ما كان مقطوع: شريط «تم الاتصال بالشبكة مرة أخرى» في نفس
//   مكان شريط «لا يوجد اتصال» بالظبط، فالإحساس إن الحالة اتغيّرت في مكانها.
// - وكل اللي فشل بسبب الأوفلاين بيتنادى تاني تلقائيًا (بدون reload).
//
// الشاشات اللي بتحمّل داتا بنفسها بتسجّل في reconnectBus، والستور بيتحدّث هنا
// للـslices الأساسية.

import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { emitReconnect } from "../../lib/reconnectBus";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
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
  const session = useSelector((state: RootState) => state.auth.session);

  const previous = useRef<boolean | null>(isConnected);
  const [visible, setVisible] = useState(false);
  const slide = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    const wasOffline = previous.current === false;
    previous.current = isConnected;
    if (!wasOffline || isConnected !== true) return;

    setVisible(true);
    Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();

    emitReconnect();

    const state = (dispatch as unknown as { getState?: () => RootState }).getState?.();
    if (state) {
      void dispatch(fetchHeroes(state.heroes.lastSync));
      void dispatch(fetchActiveEvents());
    }
    if (session?.user) void dispatch(fetchProfile({ user: session.user, lastSync: null }));

    const timer = setTimeout(() => {
      Animated.timing(slide, { toValue: -1, duration: 180, useNativeDriver: true }).start(() =>
        setVisible(false),
      );
    }, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [isConnected, dispatch, slide, session]);

  if (!visible) return null;

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLabel="تم الاتصال بالشبكة مرة أخرى"
      style={[
        styles.bar,
        {
          paddingTop: insets.top + 4,
          opacity: slide.interpolate({ inputRange: [-1, 0], outputRange: [0, 1] }),
          transform: [
            { translateY: slide.interpolate({ inputRange: [-1, 0], outputRange: [-28, 0] }) },
          ],
        },
      ]}
    >
      <Ionicons name="checkmark-circle" size={13} color={theme.onSuccess} />
      <Text style={styles.text}>تم الاتصال بالشبكة مرة أخرى</Text>
    </Animated.View>
  );
}

// نفس هندسة شريط «لا يوجد اتصال» (OfflineAppBar) بالحرف: شريط في التدفق،
// نفس الحشو، نفس حجم النص — الفرق اللون والحالة بس.
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingBottom: 5,
      paddingHorizontal: 10,
      backgroundColor: theme.success,
    },
    text: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11,
      color: theme.onSuccess,
      writingDirection: "rtl",
      textAlign: "center",
    },
  });
