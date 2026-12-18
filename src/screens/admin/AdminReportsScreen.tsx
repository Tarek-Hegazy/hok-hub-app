import { formatDateTime } from "../../lib/format";
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";

interface AdminReport {
  id: string;
  reporter_username: string | null;
  reported_username: string | null;
  reported_short_id: string | null;
  reported_user_id: string;
  message_text: string | null;
  reason: string | null;
  is_read: boolean;
  created_at: string;
}

export default function AdminReportsScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc("admin_list_reports", { p_limit: 100 });
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setError(null);
    setReports((data ?? []) as AdminReport[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const runAction = async (
    report: AdminReport,
    action: () => Promise<{ error: { message: string } | null }>,
    successText: string
  ) => {
    setBusyId(report.id);
    const { error: actionError } = await action();
    if (actionError) {
      Toast.show({ type: "error", text1: "خطأ", text2: actionError.message });
      setBusyId(null);
      return;
    }
    const mark = await supabase.rpc("admin_mark_report_read", { p_id: report.id });
    if (mark.error) {
      Toast.show({ type: "error", text1: "خطأ", text2: mark.error.message });
    } else {
      Toast.show({ type: "success", text1: successText, text2: report.reported_username ?? "" });
    }
    await load();
    setBusyId(null);
  };

  const unread = reports.filter((item) => !item.is_read).length;

  return (
    <View style={styles.container}>
      <CustomHeader
        title="البلاغات"
        subtitle={unread > 0 ? `${unread} جديدة من ${reports.length}` : `${reports.length} بلاغ`}
        canGoBack
      />
      {loading ? (
        <ActivityIndicator color={theme.primary} size="large" style={styles.loader} />
      ) : error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={reports}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<Text style={styles.hint}>لا توجد بلاغات بعد.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, !item.is_read && styles.cardUnread]}>
              <View style={styles.topRow}>
                <Text style={styles.title}>
                  المُبلَّغ عنه: {item.reported_username ?? "-"}
                </Text>
                {!item.is_read ? <View style={styles.dot} /> : null}
                <Text style={styles.date}>
                  {formatDateTime(item.created_at)}
                </Text>
              </View>
              <Text style={styles.meta}>
                آيدي {item.reported_short_id ?? "-"} · بلاغ من {item.reporter_username ?? "-"}
                {item.reason ? ` · ${item.reason}` : ""}
              </Text>
              {item.message_text ? (
                <Text selectable style={styles.message}>
                  {item.message_text}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.pill}
                  disabled={busyId === item.id}
                  accessibilityRole="button"
                  onPress={() =>
                    void runAction(
                      item,
                      async () =>
                        await supabase.rpc("admin_mute_user", {
                          p_user_id: item.reported_user_id,
                          p_hours: 24,
                        }),
                      "تم الميوت 24 ساعة"
                    )
                  }
                >
                  <Text style={styles.pillText}>ميوت 24 ساعة</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pill, styles.dangerPill]}
                  disabled={busyId === item.id}
                  accessibilityRole="button"
                  onPress={() =>
                    void runAction(
                      item,
                      async () =>
                        await supabase.rpc("admin_set_banned", {
                          p_user_id: item.reported_user_id,
                          p_banned: true,
                        }),
                      "تم حظر الحساب"
                    )
                  }
                >
                  <Text style={[styles.pillText, styles.dangerText]}>حظر الحساب</Text>
                </TouchableOpacity>
                {!item.is_read ? (
                  <TouchableOpacity
                    style={styles.pill}
                    disabled={busyId === item.id}
                    accessibilityRole="button"
                    onPress={() =>
                      void runAction(
                        item,
                        async () => ({ error: null }),
                        "تم تعليمه كمقروء"
                      )
                    }
                  >
                    <Text style={styles.pillText}>تعليم كمقروء</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg },
    loader: { marginTop: SPACING.xxxl },
    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      gap: 6,
    },
    cardUnread: { borderColor: theme.goldBorder, backgroundColor: theme.goldWash },
    topRow: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    title: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right", flexShrink: 1 },
    dot: { width: 8, height: 8, borderRadius: RADIUS.pill, backgroundColor: theme.error },
    date: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "left", flex: 1 },
    meta: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    message: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    actions: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.sm, marginTop: 2 },
    pill: {
      minHeight: 36,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    pillText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    dangerPill: { backgroundColor: theme.errorWash, borderColor: theme.errorBorder },
    dangerText: { color: theme.error },
    hint: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "center", marginTop: SPACING.xl },
    errorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      margin: SPACING.lg,
      backgroundColor: theme.errorWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
    },
    errorText: { ...TYPOGRAPHY.bodySmall, color: theme.error, textAlign: "right", flex: 1 },
  });
