// src/components/shared/OfflineAppBar.tsx
//
// شريط «لا يوجد اتصال» على مستوى التطبيق كله: بيظهر فوق كل الشاشات مرة واحدة.
// قبل كده الرسالة كانت موجودة في ٧ شاشات بس من ٦٠.
//
// ملاحظة: ده مش بديل لـOfflineBanner الأصلي (الشريط المتحرك اللي بيطلع من تحت
// في مشغل الفيديو) — ده مكون تاني جانب، والاتنين شغالين.
//
// شريط رفيع أعلى الشاشة بيظهر بس لما الجهاز يبقى مش متصل. قبل كده رسالة
// «لا يوجد اتصال» كانت متغطية في ٧ شاشات من ٦٠، والباقي بيبان كأنه فاضي أو
// معلّق. الشريط ده بيلزم كل الشاشات مرة واحدة من غير ما نلمس ستين ملف.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, PanResponder } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { isServerDegraded, runRetry, subscribeNetworkHealth } from "../../lib/networkHealth";
import { setOfflineBarVisible } from "../../lib/offlineBarState";

export default function OfflineAppBar() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const isConnected = useNetworkStatus();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [serverDown, setServerDown] = React.useState(isServerDegraded());

  React.useEffect(() => subscribeNetworkHealth(setServerDown), []);

  // الشريط بيظهر في حالتين مختلفتين: النت مقطوع عند الجهاز، أو النت واصل
  // والطلبات بترجع فشل (سيرفر واقع) — والتانية كان المستخدم بيفضل من غير أي
  // إشارة خالص.
  const offline = isConnected === false;
  // المستخدم يقدر يقفل الشريط (بالضغط عليه أو بالسحب لفوق) عشان مايفضلش واخد
  // جزء من الشاشة للأبد. الإغلاق بيترجع يتصفّر أول ما حالة الاتصال تتغيّر،
  // فأي انقطاع جديد بيظهر الشريط من تاني.
  const [dismissed, setDismissed] = React.useState(false);
  const stateKey = offline ? "offline" : serverDown ? "server" : "ok";
  React.useEffect(() => {
    setDismissed(false);
  }, [stateKey]);

  // سحب لفوق = إغلاق.
  const swipeUp = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => g.dy < -6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderRelease: (_e, g) => {
          if (g.dy < -18) setDismissed(true);
        },
      }),
    [],
  );

  const shown = isConnected !== null && (offline || serverDown) && !dismissed;

  // الهيدرين بيقروا الحالة دي عشان مايحسبوش مساحة شريط الحالة مرتين.
  React.useEffect(() => {
    setOfflineBarVisible(shown);
    return () => setOfflineBarVisible(false);
  }, [shown]);

  // null = لسه بيتحقق؛ بنسكت في الحالة دي عشان مايظهرش شريط كاذب عند الفتح.
  if (!shown) return null;

  return (
    <View
      // الخلفية بتغطي شريط الحالة (زي ما هو عاجبه)، والمحتوى بيبدأ تحته:
      // كان paddingTop = ٣٠٪ من الـinset فالنص والزرار كانوا ورا شريط الحالة.
      style={[styles.bar, { paddingTop: insets.top + 4 }]}
      {...swipeUp.panHandlers}
      accessibilityRole="button"
      accessibilityLabel="إغلاق شريط عدم الاتصال"
    >
      <TouchableOpacity
        onPress={() => setDismissed(true)}
        accessibilityRole="button"
        accessibilityLabel="إغلاق"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.close}
      >
        <Ionicons name="close" size={14} color={theme.onPrimary} />
      </TouchableOpacity>
      <Ionicons
        name={offline ? "cloud-offline-outline" : "warning-outline"}
        size={13}
        color={theme.onPrimary}
      />
      <Text style={styles.text}>
        {offline
          ? "لا يوجد اتصال بالإنترنت — بعض البيانات مش هتتحدّث"
          : "السيرفر مش بيرد دلوقتي — جرّب تحديث الصفحة بعد شوية"}
      </Text>
      <TouchableOpacity
        onPress={runRetry}
        style={styles.retry}
        accessibilityRole="button"
        accessibilityLabel="جرّب تاني"
      >
        <Text style={styles.retryText}>جرّب تاني</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    bar: {
      // شريط في التدفق مش overlay: لو كان absolute كان هيغطي هيدر الشاشة
      // وزرار الرجوع تحته.
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingBottom: 5,
      paddingHorizontal: 10,
      backgroundColor: theme.error,
    },
    retry: {
      marginHorizontal: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: theme.onPrimary,
    },
    retryText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      color: theme.onPrimary,
    },
    close: {
      marginHorizontal: 4,
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    text: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11,
      color: theme.onPrimary,
      writingDirection: "rtl",
      textAlign: "center",
    },
  });
