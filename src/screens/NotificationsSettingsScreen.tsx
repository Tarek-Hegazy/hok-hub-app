// src/screens/NotificationsSettingsScreen.tsx

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Switch, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { SPACING } from "../theme/layout";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { syncNotificationPrefs } from "../lib/pushRegistration";
import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_KINDS,
  NotificationKind,
  NotificationPrefs,
  loadNotificationPrefs,
  saveNotificationPrefs,
} from "../lib/notificationPrefs";

interface NotificationsModuleLike {
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
}

// بنحمّل الحزمة بالطريقة دي عشان الشاشة تشتغل حتى لو الحزمة مش موجودة.
function loadNotifications(): NotificationsModuleLike | null {
  try {
    return eval("require('expo-notifications')") as NotificationsModuleLike;
  } catch {
    return null;
  }
}

export default function NotificationsSettingsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const userId = useSelector((state: RootState) => state.auth.session?.user.id ?? null);

  const refreshPermission = useCallback(async () => {
    const notifications = loadNotifications();
    if (!notifications) {
      setPermissionGranted(null);
      return;
    }
    try {
      const current = await notifications.getPermissionsAsync();
      setPermissionGranted(current.status === "granted");
    } catch {
      setPermissionGranted(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadNotificationPrefs().then((loaded) => {
      if (!cancelled) setPrefs(loaded);
    });
    void refreshPermission();
    return () => {
      cancelled = true;
    };
  }, [refreshPermission]);

  const toggle = useCallback(
    (key: NotificationKind, value: boolean) => {
      setPrefs((current) => {
        const next = { ...current, [key]: value };
        void saveNotificationPrefs(next);
        void syncNotificationPrefs(userId, next);
        return next;
      });
    },
    [userId],
  );

  const requestPermission = useCallback(async () => {
    const notifications = loadNotifications();
    if (!notifications || busy) return;
    setBusy(true);
    try {
      const result = await notifications.requestPermissionsAsync();
      setPermissionGranted(result.status === "granted");
    } catch {
      setPermissionGranted(false);
    } finally {
      setBusy(false);
    }
  }, [busy]);

  return (
    <ScreenContainer withImage>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>الإشعارات</Text>
        <Text style={styles.subtitle}>اختار إيه اللي يوصلك على الموبايل</Text>

        {permissionGranted === false && (
          <View style={styles.permissionCard}>
            <View style={styles.permissionTextWrap}>
              <Text style={styles.permissionTitle}>الإشعارات مقفولة من النظام</Text>
              <Text style={styles.permissionBody}>فعّل الإشعارات عشان يوصلك اللي مختاره تحت.</Text>
            </View>
            <TouchableOpacity
              style={[styles.permissionButton, busy && styles.permissionButtonBusy]}
              accessibilityRole="button"
              accessibilityLabel="تفعيل الإشعارات"
              onPress={() => void requestPermission()}
              disabled={busy}
            >
              <Text style={styles.permissionButtonText}>تفعيل</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.list}>
          {NOTIFICATION_KINDS.map(({ key, label, description }, index) => (
            <View
              key={key}
              style={[styles.row, index === NOTIFICATION_KINDS.length - 1 && styles.rowLast]}
            >
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowLabel}>{label}</Text>
                <Text style={styles.rowDescription}>{description}</Text>
              </View>
              <Switch
                value={prefs[key]}
                onValueChange={(value) => toggle(key, value)}
                trackColor={{ false: theme.border, true: `${theme.primary}80` }}
                thumbColor={prefs[key] ? theme.primary : theme.surfaceElevated}
                ios_backgroundColor={theme.border}
                accessibilityRole="switch"
                accessibilityLabel={label}
                accessibilityState={{ checked: prefs[key] }}
              />
            </View>
          ))}
        </View>

        <View style={styles.noteRow}>
          <Ionicons name="information-circle-outline" size={16} color={theme.textMuted} />
          <Text style={styles.note}>
            التفضيلات بتتحفظ على جهازك، والإشعارات اللي بتيجي من نوع مقفول مش هتظهر.
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: SPACING.md,
      paddingTop: SPACING.md,
      paddingBottom: 40,
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 22,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      color: theme.textSecondary,
      marginTop: 4,
      marginBottom: SPACING.md,
      textAlign: "right",
      writingDirection: "rtl",
    },
    permissionCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: `${theme.primary}66`,
      backgroundColor: theme.surface,
      marginBottom: SPACING.md,
    },
    permissionTextWrap: { flex: 1 },
    permissionTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    permissionBody: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 2,
      textAlign: "right",
      writingDirection: "rtl",
    },
    permissionButton: {
      minWidth: 72,
      minHeight: 36,
      paddingHorizontal: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    permissionButtonBusy: { opacity: 0.5 },
    permissionButtonText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      color: theme.primary,
    },
    list: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      minHeight: 58,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowTextWrap: { flex: 1 },
    rowLabel: {
      fontFamily: APP_FONT.semibold,
      fontSize: 14,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowDescription: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 2,
      textAlign: "right",
      writingDirection: "rtl",
    },
    noteRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 6,
      marginTop: SPACING.md,
    },
    note: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
