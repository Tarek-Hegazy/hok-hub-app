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
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { isServerDegraded, subscribeNetworkHealth } from "../../lib/networkHealth";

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
  // null = لسه بيتحقق؛ بنسكت في الحالة دي عشان مايظهرش شريط كاذب عند الفتح.
  if (isConnected === null || (!offline && !serverDown)) return null;

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 4 }]} pointerEvents="none">
      <Ionicons name={offline ? "cloud-offline-outline" : "warning-outline"} size={13} color={theme.onPrimary} />
      <Text style={styles.text}>
        {offline
          ? "لا يوجد اتصال بالإنترنت — بعض البيانات مش هتتحدّث"
          : "السيرفر مش بيرد دلوقتي — جرّب تحديث الصفحة بعد شوية"}
      </Text>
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
    text: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11,
      color: theme.onPrimary,
      writingDirection: "rtl",
      textAlign: "center",
    },
  });
