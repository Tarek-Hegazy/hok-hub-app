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
import { notificationsModule } from "../lib/notificationsModule";
import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_GROUPS,
  NOTIFICATION_KINDS,
  NotificationKind,
  NotificationPrefs,
  loadNotificationPrefs,
  loadNotificationPrefsFromServer,
  saveNotificationPrefs,
} from "../lib/notificationPrefs";

interface NotificationsModuleLike {
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
}

// بنحمّل الحزمة من notificationsModule (استيراد ثابت على الموبايل، null على الويب).
function loadNotifications(): NotificationsModuleLike | null {
  try {
    return notificationsModule as unknown as NotificationsModuleLike | null;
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

  // المفتاح الرئيسي للمجموعة بيفتح/بيقفل كل أنواعها مرة واحدة.
  const toggleGroup = useCallback(
    (kinds: NotificationKind[], value: boolean) => {
      setPrefs((current) => {
        const next = { ...current };
        kinds.forEach((kind) => {
          next[kind] = value;
        });
        void saveNotificationPrefs(next);
        return next;
      });
    },
    [setPrefs],
  );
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
    // السيرفر هو اللي بيفلتر قبل الإرسال، فبنقرا منه الأول ونحدّث المحلي.
    void loadNotificationPrefsFromServer().then(async (serverPrefs) => {
      const loaded = serverPrefs ?? (await loadNotificationPrefs());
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
        {permissionGranted === false && (
          <View style={styles.permissionCard}>
            <View style={styles.permissionTextWrap}>
              <Text style={styles.permissionTitle}>الإشعارات مقفولة من النظام</Text>
              <Text style={styles.permissionBody}>فعّل الإشعارات ليصلك ما اخترته أدناه.</Text>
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

        {NOTIFICATION_GROUPS.map((group) => {
          const groupOn = group.kinds.every((kind) => prefs[kind] !== false);
          return (
            <View key={group.key} style={styles.group}>
              <View style={styles.groupHeader}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.groupLabel}>{group.label}</Text>
                  <Text style={styles.groupDescription}>{group.description}</Text>
                </View>
                {/* مفتاح رئيسي للمجموعة: بيقفل أو بيفتح كل أنواعها مع بعض. */}
                <Switch
                  value={groupOn}
                  onValueChange={(value) => toggleGroup(group.kinds, value)}
                  trackColor={{ false: theme.border, true: `${theme.primary}80` }}
                  thumbColor={groupOn ? theme.primary : theme.surfaceElevated}
                  ios_backgroundColor={theme.border}
                  accessibilityRole="switch"
                  accessibilityLabel={`كل ${group.label}`}
                  accessibilityState={{ checked: groupOn }}
                />
              </View>
              {/* مجموعة بمفتاح واحد (زي «الشحن»): العنوان والمفتاح هما الصف
                  نفسه، فمفيش صف جوّه صف بنفس الوصف. */}
              {group.kinds.length > 1 ? (
                <View style={styles.list}>
                  {group.kinds.map((kind) => {
                    const meta = NOTIFICATION_KINDS.find((item) => item.key === kind);
                    if (!meta) return null;
                    const isLast = kind === group.kinds[group.kinds.length - 1];
                    return (
                      <View
                        key={kind}
                        style={[styles.row, isLast && styles.rowLast]}
                        accessibilityState={{ checked: prefs[kind] }}
                      >
                        <View style={styles.rowTextWrap}>
                          <Text style={styles.rowLabel}>{meta.label}</Text>
                          <Text style={styles.rowDescription}>
                            {prefs[kind] === false
                              ? `لن يصلك: ${meta.description}`
                              : meta.description}
                          </Text>
                        </View>
                        <Switch
                          value={prefs[kind]}
                          onValueChange={(value) => toggle(kind, value)}
                          trackColor={{ false: theme.border, true: `${theme.primary}80` }}
                          thumbColor={prefs[kind] ? theme.primary : theme.surfaceElevated}
                          ios_backgroundColor={theme.border}
                          accessibilityRole="switch"
                          accessibilityLabel={meta.label}
                          accessibilityState={{ checked: prefs[kind] }}
                        />
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}

        <View style={styles.noteRow}>
          <Ionicons name="information-circle-outline" size={16} color={theme.textMuted} />
          <Text style={styles.note}>تُحفظ التفضيلات على جهازك، والإشعارات من نوع مغلق لن تظهر.</Text>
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
    group: { marginBottom: SPACING.md },
    groupHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.primary + "44",
      backgroundColor: theme.primaryFill + "0F",
      marginBottom: 8,
    },
    groupLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: 14,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    groupDescription: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textSecondary,
      marginTop: 2,
      textAlign: "right",
      writingDirection: "rtl",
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
