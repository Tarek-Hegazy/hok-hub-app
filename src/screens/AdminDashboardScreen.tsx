import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { useTheme } from "../context/ThemeContext";
import { TYPOGRAPHY } from "../theme/typography";
import { ThemeColors } from "../theme/theme";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../theme/layout";
import { supabase } from "../lib/supabaseClient";
import { RootState } from "../store/store";
import ConfirmationModal from "../components/shared/ConfirmationModal";

interface AdminStats {
  registered: number;
  visitors_total: number;
  active_now: number;
  active_users_now: number;
  banned: number;
  new_today: number;
  shop_owners: number;
}

interface AdminUser {
  id: string;
  username: string;
  email: string | null;
  account_type: string | null;
  is_admin: boolean;
  is_banned: boolean;
  created_at: string | null;
  last_seen_at: string | null;
}

const PAGE = 100;

interface AdminFeedback {
  id: string;
  category: string;
  message: string;
  contact_email: string | null;
  username: string | null;
  is_read: boolean;
  created_at: string;
}

const FEEDBACK_LABELS: Record<string, string> = {
  suggestion: "اقتراح",
  problem: "مشكلة أو عطل",
  inquiry: "استفسار",
  contact: "استفسار",
  other: "أخرى",
};

const ACCOUNT_TYPES = [
  "USER",
  "MODERATOR",
  "SHOP_OWNER",
  "STREAMER",
  "CONTENT_CREATOR",
  "ADMIN",
] as const;

const MUTE_DAYS = [1, 3, 7, 30, 0] as const;

/** Fallback labels for a section key the sections table no longer carries. */
const SECTION_KEY_LABELS: Record<string, string> = {
  heroes: "الأبطال",
  items: "المعدات",
  spells: "التعويذات",
  emblems: "الأركانا",
  tier_list: "تيير ليست",
  redeem_codes: "أكواد الاسترداد",
  build_compare: "قارن البيلد",
};

export default function AdminDashboardScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const sections = useSelector((state: RootState) => state.sections.data);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [sectionViews, setSectionViews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<AdminUser | null>(null);
  const [feedback, setFeedback] = useState<AdminFeedback[]>([]);
  const [reports, setReports] = useState<any[]>([]);

  const sectionLabel = useCallback(
    (key: string) => {
      const match = sections.find((section) => section.key === key || section.id === key);
      const title = match?.title?.ar;
      return title ?? SECTION_KEY_LABELS[key] ?? key;
    },
    [sections]
  );

  const loadReports = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_reports", { p_limit: 50 });
    if (error) {
      setReportsError(error.message);
      return;
    }
    setReportsError(null);
    if (Array.isArray(data)) setReports(data);
  }, []);

  const loadFeedback = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_feedback", { p_limit: 50 });
    if (error) {
      setFeedbackError(error.message);
      return;
    }
    setFeedbackError(null);
    if (Array.isArray(data)) setFeedback(data as AdminFeedback[]);
  }, []);

  useEffect(() => {
    void loadReports();
    void loadFeedback();
    supabase
      .from("section_views")
      .select("*")
      .then(({ data }) => {
        if (data) setSectionViews(data);
      });
  }, [loadReports, loadFeedback]);

  const markFeedbackRead = async (item: AdminFeedback) => {
    if (item.is_read) return;
    setFeedback((cur) => cur.map((f) => (f.id === item.id ? { ...f, is_read: true } : f)));
    await supabase.rpc("admin_mark_feedback_read", { p_id: item.id });
  };

  const load = useCallback(async (query: string) => {
    const [statsRes, usersRes] = await Promise.all([
      supabase.rpc("admin_stats"),
      supabase.rpc("admin_list_users", {
        p_search: query.trim(),
        p_limit: PAGE,
        p_offset: 0,
      }),
    ]);

    if (statsRes.error) {
      setStatsError(statsRes.error.message);
    } else {
      setStatsError(null);
      setStats(statsRes.data as AdminStats);
    }

    if (usersRes.error) {
      setUsersError(usersRes.error.message);
      setUsers([]);
    } else {
      setUsersError(null);
      setUsers((usersRes.data ?? []) as AdminUser[]);
    }
  }, []);

  useEffect(() => {
    load("")
      .catch((e: any) => setUsersError(e?.message ?? "تعذر تحميل لوحة الأدمن"))
      .finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => {
      load(search).catch((e: any) =>
        Toast.show({ type: "error", text1: "خطأ", text2: e?.message })
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [search, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([load(search), loadFeedback(), loadReports()]);
    } catch (e: any) {
      Toast.show({ type: "error", text1: "خطأ", text2: e?.message });
    } finally {
      setRefreshing(false);
    }
  };

  const copyUsers = async () => {
    const text = users
      .map(
        (u, i) =>
          `${i + 1}. ${u.username} | ${u.email ?? "-"} | ${u.account_type ?? "USER"}${u.is_banned ? " | محظور" : ""}`
      )
      .join("\n");
    await Clipboard.setStringAsync(text);
    Toast.show({ type: "success", text1: "تم النسخ", text2: `${users.length} مستخدم` });
  };

  const toggleBan = async () => {
    if (!banTarget) return;
    const target = banTarget;
    setBanTarget(null);
    const { error: rpcError } = await supabase.rpc("admin_set_banned", {
      p_user_id: target.id,
      p_banned: !target.is_banned,
    });
    if (rpcError) {
      Toast.show({ type: "error", text1: "خطأ", text2: rpcError.message });
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, is_banned: !u.is_banned } : u))
    );
    Toast.show({
      type: "success",
      text1: target.is_banned ? "تم فك الحظر" : "تم الحظر",
      text2: target.username,
    });
    load(search).catch(() => undefined);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  const cards: { label: string; value: number }[] = stats
    ? [
        { label: "حسابات مسجلة", value: stats.registered },
        { label: "زوار (أجهزة)", value: stats.visitors_total },
        { label: "فاتحين الآن", value: stats.active_now },
        { label: "مسجلين فاتحين الآن", value: stats.active_users_now },
        { label: "جدد اليوم", value: stats.new_today },
        { label: "محظورين", value: stats.banned },
        { label: "أصحاب متاجر شحن", value: stats.shop_owners },
      ]
    : [];

  const renderError = (message: string) => (
    <View style={styles.errorRow}>
      <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={users}
        keyExtractor={(u) => u.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.cards}>
              {cards.map((c) => (
                <View key={c.label} style={styles.card}>
                  <Text style={styles.cardValue}>{c.value}</Text>
                  <Text style={styles.cardLabel}>{c.label}</Text>
                </View>
              ))}
            </View>
            {statsError ? renderError(statsError) : null}

            <Text style={styles.sectionTitle}>مشاهدات الأقسام</Text>
            {sectionViews.length === 0 ? (
              <Text style={styles.hint}>لا توجد مشاهدات مسجلة بعد.</Text>
            ) : (
              <View style={styles.listCard}>
                {sectionViews.map((v: any, index: number) => (
                  <View
                    key={v.section_key}
                    style={[
                      styles.listRow,
                      index < sectionViews.length - 1 && styles.listRowDivider,
                    ]}
                  >
                    <Text style={styles.listRowLabel}>{sectionLabel(v.section_key)}</Text>
                    <Text style={styles.listRowValue}>{v.view_count}</Text>
                  </View>
                ))}
              </View>
            )}

            <TextInput
              style={styles.search}
              placeholder="ابحث بالـ ID أو الاسم أو الإيميل"
              placeholderTextColor={theme.textMuted}
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
            />

            <Text style={styles.sectionTitle}>
              رسائل المستخدمين ({feedback.filter((f) => !f.is_read).length} غير مقروءة)
            </Text>
            {feedbackError ? renderError(feedbackError) : null}
            {feedback.length === 0 ? (
              <Text style={styles.hint}>لا توجد رسائل بعد.</Text>
            ) : (
              feedback.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.feedbackCard, !item.is_read && styles.feedbackUnread]}
                  onPress={() => void markFeedbackRead(item)}
                  accessibilityRole="button"
                >
                  <Text style={styles.feedbackMeta}>
                    {FEEDBACK_LABELS[item.category] ?? item.category}
                    {item.username ? ` · ${item.username}` : " · زائر"}
                    {item.contact_email ? ` · ${item.contact_email}` : ""}
                    {` · ${new Date(item.created_at).toLocaleString("ar-EG")}`}
                    {item.is_read ? "" : " · جديد"}
                  </Text>
                  <Text selectable style={styles.feedbackMessage}>
                    {item.message}
                  </Text>
                </TouchableOpacity>
              ))
            )}

            <Text style={styles.sectionTitle}>
              بلاغات الشات ({reports.filter((r) => !r.is_read).length} غير مقروءة)
            </Text>
            {reportsError ? renderError(reportsError) : null}
            {reports.length === 0 ? (
              <Text style={styles.hint}>لا توجد بلاغات بعد.</Text>
            ) : (
              reports.map((report) => (
                <View
                  key={report.id}
                  style={[styles.feedbackCard, !report.is_read && styles.feedbackUnread]}
                >
                  <Text style={styles.feedbackMeta}>
                    المُبلَّغ عنه: {report.reported_username ?? "-"} · آيدي{" "}
                    {report.reported_short_id ?? "-"}
                    {` · بلاغ من ${report.reporter_username ?? "-"}`}
                    {` · ${new Date(report.created_at).toLocaleString("ar-EG")}`}
                  </Text>
                  <Text selectable style={styles.feedbackMessage}>
                    {report.message_text}
                  </Text>
                  <View style={styles.reportActions}>
                    <TouchableOpacity
                      style={styles.smallPill}
                      accessibilityRole="button"
                      onPress={async () => {
                        await supabase.rpc("admin_mute_user", {
                          p_user_id: report.reported_user_id,
                          p_hours: 24,
                        });
                        await supabase.rpc("admin_mark_report_read", { p_id: report.id });
                        void loadReports();
                      }}
                    >
                      <Text style={styles.smallPillText}>ميوت 24 ساعة</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallPill, styles.dangerPill]}
                      accessibilityRole="button"
                      onPress={async () => {
                        await supabase.rpc("admin_set_banned", {
                          p_user_id: report.reported_user_id,
                          p_banned: true,
                        });
                        await supabase.rpc("admin_mark_report_read", { p_id: report.id });
                        void loadReports();
                      }}
                    >
                      <Text style={[styles.smallPillText, styles.dangerPillText]}>
                        حظر الحساب
                      </Text>
                    </TouchableOpacity>
                    {!report.is_read ? (
                      <TouchableOpacity
                        style={styles.smallPill}
                        accessibilityRole="button"
                        onPress={async () => {
                          await supabase.rpc("admin_mark_report_read", { p_id: report.id });
                          void loadReports();
                        }}
                      >
                        <Text style={styles.smallPillText}>تعليم كمقروء</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))
            )}

            <Text style={styles.sectionTitle}>المستخدمون</Text>
            {usersError ? renderError(usersError) : null}
            <TouchableOpacity
              style={styles.copyButton}
              onPress={copyUsers}
              accessibilityRole="button"
            >
              <Text style={styles.copyButtonText}>
                نسخ قائمة المستخدمين ({users.length})
              </Text>
            </TouchableOpacity>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.hint}>
            {usersError ? "تعذر تحميل المستخدمين." : "لا يوجد مستخدمون مطابقون."}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.userRow}>
            <View style={styles.userTop}>
              <View style={styles.userInfo}>
                <View style={styles.userNameRow}>
                  <Text style={styles.username} numberOfLines={1}>
                    {item.username}
                  </Text>
                  {item.is_admin ? (
                    <Ionicons name="shield-checkmark" size={14} color={theme.primary} />
                  ) : null}
                  {item.is_banned ? (
                    <Ionicons name="ban" size={14} color={theme.error} />
                  ) : null}
                </View>
                <Text style={styles.userMeta} numberOfLines={1}>
                  {item.email ?? "-"}
                </Text>
                <Text style={styles.userMeta}>
                  {item.account_type ?? "USER"}
                  {item.last_seen_at
                    ? ` · آخر ظهور ${new Date(item.last_seen_at).toLocaleString("ar-EG")}`
                    : ""}
                </Text>
              </View>
              {!item.is_admin ? (
                <TouchableOpacity
                  style={[
                    styles.banButton,
                    item.is_banned ? styles.unbanButton : styles.banButtonActive,
                  ]}
                  accessibilityRole="button"
                  onPress={() => setBanTarget(item)}
                >
                  <Text
                    style={[
                      styles.banButtonText,
                      item.is_banned && styles.unbanButtonText,
                    ]}
                  >
                    {item.is_banned ? "فك الحظر" : "حظر"}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.chipRow}>
              {ACCOUNT_TYPES.map((t) => {
                const active = (item.account_type ?? "USER") === t;
                return (
                  <TouchableOpacity
                    key={t}
                    accessibilityRole="button"
                    onPress={async () => {
                      await supabase.rpc("admin_set_account_type", {
                        p_user_id: item.id,
                        p_type: t,
                      });
                      load(search);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.chipRow}>
              {MUTE_DAYS.map((d) => (
                <TouchableOpacity
                  key={d}
                  accessibilityRole="button"
                  onPress={async () => {
                    await supabase.rpc("admin_mute_user_days", {
                      p_user_id: item.id,
                      p_days: d,
                    });
                    load(search);
                  }}
                  style={[styles.chip, styles.muteChip]}
                >
                  <Text style={styles.chipText}>
                    {d === 0 ? "فك الميوت" : `ميوت ${d} يوم`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      />
      <ConfirmationModal
        visible={!!banTarget}
        title={banTarget?.is_banned ? "فك الحظر" : "حظر مستخدم"}
        message={
          banTarget?.is_banned
            ? `فك حظر ${banTarget?.username}؟`
            : `حظر ${banTarget?.username}؟ مش هيقدر يكمل في التطبيق.`
        }
        confirmText={banTarget?.is_banned ? "فك الحظر" : "حظر"}
        cancelText="إلغاء"
        onConfirm={toggleBan}
        onCancel={() => setBanTarget(null)}
      />
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background, padding: SPACING.lg },
    center: {
      flex: 1,
      backgroundColor: theme.background,
      alignItems: "center",
      justifyContent: "center",
      padding: SPACING.xxl,
      gap: SPACING.sm,
    },
    sectionTitle: {
      ...TYPOGRAPHY.h4,
      color: theme.textPrimary,
      textAlign: "right",
      marginTop: SPACING.lg,
      marginBottom: SPACING.sm,
    },
    errorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      backgroundColor: theme.errorWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.md,
      marginTop: SPACING.sm,
    },
    errorText: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.error,
      textAlign: "right",
      flex: 1,
    },
    hint: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: SPACING.md,
    },
    cards: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.sm },
    card: {
      backgroundColor: theme.card,
      borderColor: theme.goldHairline,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      minWidth: "30%",
      flexGrow: 1,
      alignItems: "center",
      gap: 2,
    },
    cardValue: { ...TYPOGRAPHY.h2, color: theme.primary },
    cardLabel: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "center" },
    listCard: {
      backgroundColor: theme.card,
      borderColor: theme.goldHairline,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.card,
      paddingHorizontal: SPACING.md,
    },
    listRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: MIN_TOUCH_TARGET,
      gap: SPACING.md,
    },
    listRowDivider: { borderBottomWidth: BORDER.hairline, borderBottomColor: theme.separator },
    listRowLabel: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    listRowValue: { ...TYPOGRAPHY.body, color: theme.primary },
    search: {
      backgroundColor: theme.inputBackground,
      borderColor: theme.goldHairline,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.lg,
      minHeight: 48,
      marginTop: SPACING.lg,
      color: theme.textPrimary,
      textAlign: "right",
      ...TYPOGRAPHY.body,
    },
    copyButton: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.md,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      marginTop: SPACING.sm,
      marginBottom: SPACING.md,
    },
    copyButtonText: { ...TYPOGRAPHY.body, color: theme.onPrimaryFill },
    feedbackCard: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      gap: 6,
    },
    feedbackUnread: { borderColor: theme.goldBorder, backgroundColor: theme.primarySoft },
    feedbackMeta: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
    },
    feedbackMessage: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    reportActions: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: SPACING.sm,
      marginTop: 2,
    },
    smallPill: {
      minHeight: 36,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    smallPillText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    dangerPill: { backgroundColor: theme.errorWash, borderColor: theme.errorBorder },
    dangerPillText: { color: theme.error },
    userRow: {
      backgroundColor: theme.card,
      borderColor: theme.goldHairline,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      gap: SPACING.sm,
    },
    userTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
    },
    userInfo: { flex: 1, alignItems: "flex-end", gap: 2 },
    userNameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    username: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    userMeta: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    chipRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
    },
    chip: {
      minHeight: 36,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: {
      backgroundColor: theme.primaryFill,
      borderColor: theme.primaryFill,
    },
    muteChip: { backgroundColor: theme.surface },
    chipText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    chipTextActive: { color: theme.onPrimaryFill },
    banButton: {
      borderRadius: RADIUS.md,
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.md,
      alignItems: "center",
      justifyContent: "center",
    },
    banButtonActive: { backgroundColor: theme.error },
    unbanButton: { backgroundColor: theme.success },
    banButtonText: { ...TYPOGRAPHY.bodySmall, color: theme.onError },
    unbanButtonText: { color: theme.onSuccess },
  });
