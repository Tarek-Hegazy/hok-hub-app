// src/components/shared/OfflineAppBar.tsx
//
// «لا يوجد اتصال» كبيل عائم فوق التاب بار — على مستوى التطبيق كله مرة واحدة.
//
// قبل كده كان شريط في التدفق أعلى الشاشة: بيزحزح المحتوى، وبياخد مساحة شريط
// الحالة، والهيدرين كانوا بيحسبوا نفس المساحة مرتين. دلوقتي بقى عائم:
// - مابياخدش أي مساحة ومابيزحزش حاجة، ومفيش قفزة لما يظهر أو يختفي.
// - نفس مكانUpdatePill (فوق التاب بار)، ولما الاتنين يظهروا بيتستاك فوق بعض
//   بفاصل صغير بدل ما يتغطّوا.
// - نص قصير + «جرّب تاني» + «✕» يقفله. القفل بيفضل شغال لحد ما الاتصال يرجع
//   فعلًا، وبعدها بيتصفّر عشان انقطاع جديد يظهر تاني.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { isServerDegraded, runRetry, subscribeNetworkHealth } from "../../lib/networkHealth";
import { getOtaStatus, subscribeOtaStatus, type OtaStatus } from "../../lib/otaUpdate";

/** ارتفاع البيل التاني (تحديث التطبيق) + الفاصل بينهم. */
const STACK_GAP = 8;
const UPDATE_PILL_HEIGHT = 32;

export default function OfflineAppBar() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const isConnected = useNetworkStatus();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [serverDown, setServerDown] = useState(isServerDegraded());

  useEffect(() => subscribeNetworkHealth(setServerDown), []);

  // بيل التحديث لو ظاهر، بنستاك فوقه.
  const [otaStatus, setOtaStatus] = useState<OtaStatus>(getOtaStatus());
  useEffect(() => subscribeOtaStatus(setOtaStatus), []);
  const updatePillVisible = otaStatus === "downloading" || otaStatus === "ready";

  // الشريط بيظهر في حالتين: النت مقطوع عند الجهاز، أو النت واصل والطلبات
  // بترجع فشل (سيرفر واقع).
  const offline = isConnected === false;
  const active = isConnected !== null && (offline || serverDown);

  // القفل: بيفضل مخفي لحد ما الاتصال يرجع فعلًا (مش مجرد تغيير في الحالة).
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (isConnected === true && !serverDown) setDismissed(false);
  }, [isConnected, serverDown]);

  const shown = active && !dismissed;

  // الظهور والاختفاء بحركة ناعمة: بنسيب المكون مركّب لحد ما حركة الخروج تخلص.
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

  if (!mounted) return null;

  const bottom =
    insets.bottom +
    TAB_BAR_HEIGHT +
    SPACING.md +
    (updatePillVisible ? UPDATE_PILL_HEIGHT + STACK_GAP : 0);

  return (
    <Animated.View
      pointerEvents="box-none"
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
      <View style={styles.pill}>
        <Ionicons
          name={offline ? "cloud-offline-outline" : "warning-outline"}
          size={14}
          color={theme.onError}
        />
        <Text style={styles.text}>{offline ? "لا يوجد اتصال" : "السيرفر مش بيرد"}</Text>
        <TouchableOpacity
          onPress={runRetry}
          style={styles.retry}
          accessibilityRole="button"
          accessibilityLabel="جرّب تاني"
        >
          <Text style={styles.retryText}>جرّب تاني</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setDismissed(true)}
          accessibilityRole="button"
          accessibilityLabel="إغلاق"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.close}
        >
          <Ionicons name="close" size={13} color={theme.onError} />
        </TouchableOpacity>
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
      borderColor: theme.error,
      backgroundColor: theme.error,
      shadowColor: theme.error,
      shadowOpacity: 0.28,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 8,
    },
    text: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      color: theme.onError,
      writingDirection: "rtl",
      textAlign: "right",
    },
    retry: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.onError,
    },
    retryText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      color: theme.onError,
      writingDirection: "rtl",
    },
    close: { paddingHorizontal: 2 },
  });
