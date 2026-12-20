// src/components/shared/UpdatePill.tsx
//
// شريط صغير بيقول الحقيقة وقت التحديث الهوائي: «بينزّل تحديث…» و«التحديث جاهز».
// من غيره التنزيل كان بيحصل في الخلفية من غير أي أثر، والمستخدم مايعرفش إن
// فيه تحديث جاي ولا إنه جاهز. مش زرار ومش بياخد لمس — معلومة بس.

import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import {
  applyUpdateNow,
  getOtaStatus,
  subscribeOtaStatus,
  type OtaStatus,
} from "../../lib/otaUpdate";

export default function UpdatePill() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [status, setStatus] = useState<OtaStatus>(getOtaStatus());

  useEffect(() => subscribeOtaStatus(setStatus), []);

  if (status !== "downloading" && status !== "ready") return null;

  // «جاهز» بقى معاه زرار: بدل ما نقول للمستخدم اقفل وافتح، بنعمل reload
  // للـJS في مكانه بـUpdates.reloadAsync (applyUpdateNow) وبيدخل على النسخة
  // اللي اتنزّلت فورًا.
  const label = status === "downloading" ? "بيتم تنزيل تحديث…" : "التحديث جاهز";

  return (
    // فوق التاب بار: كان bottom = insets.bottom + 12 فكان بيغطي «الحساب»
    // و«الرئيسية». دلوقتي بيرتفع بقيمة التاب بار كمان.
    <View
      // الزرار محتاج لمس، فالبيل بيتقفل لمس في حالة التنزيل بس.
      pointerEvents={status === "ready" ? "box-none" : "none"}
      style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_HEIGHT + SPACING.md }]}
    >
      <View style={styles.pill}>
        <Text style={styles.text}>{label}</Text>
        {status === "ready" ? (
          <TouchableOpacity
            onPress={() => void applyUpdateNow()}
            accessibilityRole="button"
            accessibilityLabel="رستر الآن"
            style={styles.restart}
          >
            <Ionicons name="refresh" size={12} color={theme.primary} />
            <Text style={styles.restartText}>رستر الآن</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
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
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      maxWidth: "92%",
      paddingHorizontal: SPACING.md,
      paddingVertical: 8,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    text: {
      fontFamily: APP_FONT.medium,
      fontSize: 12,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    restart: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
    },
    restartText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      color: theme.primary,
      writingDirection: "rtl",
    },
  });
