// src/components/shared/UpdateAvailableModal.tsx
//
// مودال «فيه تحديث جديد»: بيقارن رقم إصدار التطبيق (من app.json) بأحدث إصدار
// متاح على السوبابيز (صف app.latest_version في ui_strings). المودال بيظهر بس
// لو الإصدار اللي على السيرفر أحدث فعلاً، ومش بيظهر أوفلاين ولا لو الإصدار
// متساوي أو أحدث.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { APP_VERSION, isNewerVersion } from "../../lib/appVersion";
import { fetchLatestRelease, registerAppVersion, type AppRelease } from "../../services/appUpdate";
import { PLAY_STORE_URL } from "../../config/site";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";

const CHECK_DELAY_MS = 2500;

export default function UpdateAvailableModal() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isConnected = useNetworkStatus();
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [visible, setVisible] = useState(false);
  const checked = useRef(false);

  useEffect(() => {
    if (!isConnected || checked.current) return;
    checked.current = true;
    // تسجيل الإصدار الحالي: السيرفر بيحفظ الأعلى بس.
    void registerAppVersion();
    const timer = setTimeout(() => {
      void fetchLatestRelease()
        .then((result) => {
          if (!result) return;
          if (!isNewerVersion(result.version, APP_VERSION)) return;
          setRelease(result);
          setVisible(true);
        })
        .catch(() => {
          // فحص التحديث مالوش لازمة يعطّل التطبيق لو فشل.
        });
    }, CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isConnected]);

  if (!release) return null;

  const storeUrl = release.storeUrl;
  // الإجباري بيمنع الإغلاق بس لو فيه لينك فعلاً يقدر يحدّث منه.
  const canClose = !release.forced || !storeUrl;

  const close = () => {
    if (!canClose) return;
    setVisible(false);
  };

  const openStore = () => {
    void Linking.openURL(storeUrl || PLAY_STORE_URL).catch(() => undefined);
    if (canClose) setVisible(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {canClose ? (
            <TouchableOpacity
              style={styles.closeButton}
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
              hitSlop={10}
            >
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </TouchableOpacity>
          ) : null}

          <View style={styles.iconWrap}>
            <Ionicons name="cloud-download-outline" size={26} color={theme.primary} />
          </View>
          <Text style={styles.title}>فيه تحديث جديد</Text>
          <Text style={styles.body}>حدّث التطبيق عشان يوصلك الجديد.</Text>
          <Text style={styles.version}>
            إصدارك {APP_VERSION} — المتاح {release.version}
          </Text>

          {storeUrl ? (
            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.9}
              onPress={openStore}
              accessibilityRole="button"
            >
              <Text style={styles.primaryText}>تنزيل</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.9}
              onPress={close}
              accessibilityRole="button"
            >
              <Text style={styles.primaryText}>تمام</Text>
            </TouchableOpacity>
          )}

          {storeUrl && canClose ? (
            <TouchableOpacity
              style={styles.secondaryButton}
              activeOpacity={0.9}
              onPress={close}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>لاحقًا</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
      padding: SPACING.lg,
    },
    card: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: theme.card,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      padding: SPACING.lg,
      alignItems: "center",
      gap: SPACING.sm,
    },
    closeButton: {
      position: "absolute",
      top: 10,
      left: 10,
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    iconWrap: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.primary + "22",
      marginBottom: SPACING.xs,
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 17,
      color: theme.textPrimary,
      textAlign: "center",
    },
    body: {
      fontFamily: APP_FONT.regular,
      fontSize: 13.5,
      lineHeight: 21,
      color: theme.textSecondary,
      textAlign: "center",
    },
    version: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      color: theme.textMuted,
      textAlign: "center",
      marginBottom: SPACING.xs,
    },
    primaryButton: {
      width: "100%",
      paddingVertical: 12,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
    },
    primaryText: { fontFamily: APP_FONT.bold, fontSize: 14.5, color: theme.onPrimaryFill },
    secondaryButton: { width: "100%", paddingVertical: 10, alignItems: "center" },
    secondaryText: { fontFamily: APP_FONT.medium, fontSize: 13.5, color: theme.textSecondary },
  });
