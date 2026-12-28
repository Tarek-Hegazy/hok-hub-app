// src/components/shared/ConnectionPill.tsx
//
// المكان الوحيد في التطبيق اللي بيرسم حالة الاتصال — بيل عائم واحد فوق التاب
// بار، بيغيّر حالته بدل ما يظهر أكتر من شريط فوق بعض:
//
//   لا يوجد اتصال  →  جاري إعادة الاتصال…  →  تم الاتصال بالشبكة مرة أخرى
//
// - مابياخدش أي مساحة في التخطيط: مفيش حاجة بتتزحزح ولا قفزة.
// - نفس مكان بيل تحديث التطبيق (UpdatePill)، ولو الاتنين ظهروا بيتستاكوا
//   بفاصل صغير.
// - «✕» بيقفل بيل الانقطاع، وال قفل بيفضل لحد ما الاتصال يرجع فعلًا.
// - لما النت يرجع: بيبعت إشارة إعادة التحميل لكل الشاشات المسجّلة، وبيحدّث
//   الستور الأساسي، وبيعرض «تم الاتصال» ثانيتين ونص وبعدها بيختفي.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { isServerDegraded, runRetry, subscribeNetworkHealth } from "../../lib/networkHealth";
import { checkInternet } from "../../lib/internetProbe";
import { getOtaStatus, subscribeOtaStatus, type OtaStatus } from "../../lib/otaUpdate";
import { emitReconnect } from "../../lib/reconnectBus";
import { isResuming, subscribeResuming } from "../../lib/connectionPillState";
import type { AppDispatch, RootState } from "../../store/store";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import { fetchProfile } from "../../store/slices/profileSlice";
import { fetchActiveEvents } from "../../store/slices/eventsSlice";

type PillState = "offline" | "server" | "reconnecting" | "connected";

const CONNECTED_MS = 2500;
const STACK_GAP = 8;
const UPDATE_PILL_HEIGHT = 32;

export default function ConnectionPill() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isConnected = useNetworkStatus();
  const dispatch = useDispatch<AppDispatch>();
  const session = useSelector((state: RootState) => state.auth.session);

  const [serverDown, setServerDown] = useState(isServerDegraded());
  useEffect(() => subscribeNetworkHealth(setServerDown), []);

  const [resuming, setResumingState] = useState(isResuming());
  useEffect(() => subscribeResuming(setResumingState), []);

  // بيل التحديث لو ظاهر بنستاك فوقه.
  const [otaStatus, setOtaStatus] = useState<OtaStatus>(getOtaStatus());
  useEffect(() => subscribeOtaStatus(setOtaStatus), []);
  const updatePillVisible = otaStatus === "downloading" || otaStatus === "ready";

  // النت رجع بعد ما كان مقطوع: بنعيد تحميل كل اللي فشل، وبنعرض «تم الاتصال».
  const previous = useRef<boolean | null>(isConnected);
  const [justConnected, setJustConnected] = useState(false);
  useEffect(() => {
    const wasOffline = previous.current === false;
    previous.current = isConnected;
    if (!wasOffline || isConnected !== true) return;

    setJustConnected(true);
    emitReconnect();
    const state = (dispatch as unknown as { getState?: () => RootState }).getState?.();
    if (state) {
      void dispatch(fetchHeroes(state.heroes.lastSync));
      void dispatch(fetchActiveEvents());
    }
    if (session?.user) void dispatch(fetchProfile({ user: session.user, lastSync: null }));

    const timer = setTimeout(() => setJustConnected(false), CONNECTED_MS);
    return () => clearTimeout(timer);
  }, [isConnected, dispatch, session]);

  // القفل بيفضل شغال لحد ما الاتصال يرجع فعلًا.
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (isConnected === true && !serverDown) setDismissed(false);
  }, [isConnected, serverDown]);

  // حالة واحدة بس في أي لحظة — بالترتيب ده.
  const offline = isConnected === false;
  let state: PillState | null = null;
  if (isConnected === null) state = null;
  else if (offline) state = dismissed ? null : "offline";
  else if (serverDown) state = dismissed ? null : "server";
  else if (justConnected) state = "connected";
  else if (resuming) state = "reconnecting";

  const shown = state !== null;

  // حركة دخول/خروج ناعمة: المكون بيفضل مركّب لحد ما حركة الخروج تخلص.
  const [mounted, setMounted] = useState(shown);
  const anim = useRef(new Animated.Value(shown ? 1 : 0)).current;
  useEffect(() => {
    if (shown) {
      setMounted(true);
      Animated.timing(anim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      return;
    }
    Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) setMounted(false);
      },
    );
  }, [shown, anim]);

  if (!mounted || !state) return null;

  const isAlert = state === "offline" || state === "server";
  const backgroundColor =
    state === "connected" ? theme.success : isAlert ? theme.error : theme.card;
  const contentColor = isAlert
    ? theme.onError
    : state === "connected"
      ? theme.onSuccess
      : theme.textPrimary;
  const label =
    state === "offline"
      ? "لا يوجد اتصال"
      : state === "server"
        ? "الخادم لا يستجيب"
        : state === "reconnecting"
          ? "جاري إعادة الاتصال…"
          : "تم الاتصال بالشبكة مرة أخرى";
  const icon =
    state === "offline"
      ? "cloud-offline-outline"
      : state === "server"
        ? "warning-outline"
        : "checkmark-circle";

  const bottom =
    insets.bottom +
    TAB_BAR_HEIGHT +
    SPACING.md +
    (updatePillVisible ? UPDATE_PILL_HEIGHT + STACK_GAP : 0);

  return (
    <Animated.View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      style={[
        styles.wrap,
        {
          bottom,
          opacity: anim,
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
          ],
        },
      ]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor,
            borderColor: isAlert || state === "connected" ? backgroundColor : theme.goldHairline,
          },
        ]}
      >
        {state === "reconnecting" ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <Ionicons name={icon} size={14} color={contentColor} />
        )}
        <Text style={[styles.text, { color: contentColor }]}>{label}</Text>
        {isAlert ? (
          <TouchableOpacity
            onPress={() => {
              // «حاول مرة أخرى» لازم يعيد فحص الاتصال نفسه كمان، مش بس يحاول
              // تحميل الشاشة — قبل كده كان بيسيب الحالة «أوفلاين» زي ما هي.
              void checkInternet(true);
              runRetry();
            }}
            style={[styles.retry, { borderColor: contentColor }]}
            accessibilityRole="button"
            accessibilityLabel="حاول مرة أخرى"
          >
            <Text style={[styles.retryText, { color: contentColor }]}>حاول مرة أخرى</Text>
          </TouchableOpacity>
        ) : null}
        {isAlert ? (
          <TouchableOpacity
            onPress={() => setDismissed(true)}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.close}
          >
            <Ionicons name="close" size={13} color={contentColor} />
          </TouchableOpacity>
        ) : null}
      </View>
    </Animated.View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      position: "absolute",
      left: 0,
      right: 0,
      alignItems: "center",
      zIndex: 30,
    },
    pill: {
      // RTL: الأيقونة على اليمين، وبعدها النص، والزرار، وآخر حاجة «✕».
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      maxWidth: "92%",
      paddingHorizontal: SPACING.md,
      paddingVertical: 7,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      shadowColor: theme.primary,
      shadowOpacity: 0.22,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 8,
    },
    text: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      writingDirection: "rtl",
      textAlign: "right",
    },
    retry: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
    },
    retryText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      writingDirection: "rtl",
    },
    close: { paddingHorizontal: 2 },
  });
