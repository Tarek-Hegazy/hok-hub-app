// src/components/share/ShareFloatingButton.tsx
//
// زرار المشاركة العايم: صغير، تحت (ناحية الشمال في RTL) فوق التاب بار، مش
// بيغطّي محتوى. بيظهر بس لما shareButtonsEnabled يبقى true (الافتراضي مقفول
// لحد البيلد الجديد) ولما الشاشة تبقى جاهزة (أداة محتاجة نتيجة مثلًا).

import React, { useMemo } from "react";
import { ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { BORDER, RADIUS } from "../../theme/layout";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";
import { shareButtonsEnabled } from "../../share/shareFlag";

type Props = {
  onPress: () => void;
  /** لو الأداة محتاجة بيانات الأول: الزرار مايظهرش غير لما النتيجة تبقى موجودة. */
  ready?: boolean;
  busy?: boolean;
  /** مسافة إضافية فوق التاب بار. */
  bottomOffset?: number;
  accessibilityLabel?: string;
};

export default function ShareFloatingButton({
  onPress,
  ready = true,
  busy = false,
  bottomOffset = 0,
  accessibilityLabel = "مشاركة",
}: Props) {
  const { theme, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);
  // الأدمن بيشوف الزرار دايمًا (قبل ما الشير يتفتح لكل المستخدمين): الفلاج
  // العام لسه مقفول، والفتح للجميع بيحصل بأوتا لما الشكل يستقر (طلب طارق).
  const accountType = useSelector(
    (state: RootState) => state.profile.profile?.account_type ?? null,
  );
  const isAdmin = String(accountType || "").toUpperCase() === "ADMIN";

  if (!(shareButtonsEnabled || isAdmin) || !ready) return null;

  return (
    <TouchableOpacity
      style={[styles.button, { bottom: insets.bottom + 72 + bottomOffset }]}
      onPress={onPress}
      disabled={busy}
      // الزرار العايم بيبان جوه كابتشر البوستر كدايرة فوق الكارت — الكابتشر
      // على الويب بيخفي العنصر ده بالـid وقت التصوير بس.
      nativeID="share-fab"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      activeOpacity={0.85}
    >
      {busy ? (
        <ActivityIndicator size="small" color={theme.onPrimaryFill} />
      ) : (
        <Ionicons name="share-social-outline" size={18} color={theme.onPrimaryFill} />
      )}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors, _mode: "light" | "dark") =>
  StyleSheet.create({
    button: {
      position: "absolute",
      left: 16,
      width: 44,
      height: 44,
      borderRadius: RADIUS.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.primaryFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      shadowColor: "#000",
      shadowOpacity: 0.35,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
  });
