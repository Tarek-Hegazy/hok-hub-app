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
import { useTheme } from "../context/ThemeContext";
import { TYPOGRAPHY } from "../theme/typography";
import { ThemeColors } from "../theme/theme";
import { supabase } from "../lib/supabaseClient";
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

export default function AdminDashboardScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [sectionViews, setSectionViews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<AdminUser | null>(null);
  const [feedback, setFeedback] = useState<AdminFeedback[]>([]);
  const [reports, setReports] = useState<any[]>([]);

  const loadReports = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_reports", { p_limit: 50 });
    if (!error && Array.isArray(data)) setReports(data);
  }, []);

  useEffect(() => { void loadReports(); supabase.from("section_views").select("*").then(({data}) => { if (data) setSectionViews(data); }); }, [loadReports]);

  const loadFeedback = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_feedback", { p_limit: 50 });
    if (!error && Array.isArray(data)) setFeedback(data as AdminFeedback[]);
  }, []);

  useEffect(() => { void loadFeedback(); }, [loadFeedback]);

  const markFeedbackRead = async (item: AdminFeedback) => {
    if (item.is_read) return;
    setFeedback((cur) => cur.map((f) => (f.id === item.id ? { ...f, is_read: true } : f)));
    await supabase.rpc("admin_mark_feedback_read", { p_id: item.id });
  };

  const load = useCallback(
    async (query: string) => {
      const [statsRes, usersRes] = await Promise.all([
        supabase.rpc("admin_stats"),
        supabase.rpc("admin_list_users", {
          p_search: query.trim(),
          p_limit: PAGE,
          p_offset: 0,
        }),
      ]);
      if (statsRes.error) throw statsRes.error;
      if (usersRes.error) throw usersRes.error;
      setStats(statsRes.data as AdminStats);
      setUsers((usersRes.data ?? []) as AdminUser[]);
    },
    []
  );

  useEffect(() => {
    load("")
      .catch((e: any) => setError(e?.message ?? "تعذر تحميل لوحة الأدمن"))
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
      await load(search);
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
  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <Text style={styles.hint}>
          تأكد إن SQL لوحة الأدمن اتشغل وإن نوع حسابك ADMIN.
        </Text>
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
            <Text style={styles.sectionTitle}>مشاهدات الأقسام</Text>
            {sectionViews.map((v: any) => (
              <Text key={v.section_key} style={styles.userMeta}>{v.section_key}: {v.view_count}</Text>
            ))}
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
            {feedback.length === 0 ? (
              <Text style={styles.hint}>لا توجد رسائل بعد.</Text>
            ) : feedback.map((item) => (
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
                <Text selectable style={styles.feedbackMessage}>{item.message}</Text>
              </TouchableOpacity>
            ))}
            <Text style={styles.sectionTitle}>
              بلاغات الشات ({reports.filter((r) => !r.is_read).length} غير مقروءة)
            </Text>
            {reports.length === 0 ? (
              <Text style={styles.hint}>لا توجد بلاغات بعد.</Text>
            ) : reports.map((report) => (
              <View key={report.id} style={[styles.feedbackCard, !report.is_read && styles.feedbackUnread]}>
                <Text style={styles.feedbackMeta}>
                  المُبلَّغ عنه: {report.reported_username ?? "-"} · آيدي {report.reported_short_id ?? "-"}
                  {` · بلاغ من ${report.reporter_username ?? "-"}`}
                  {` · ${new Date(report.created_at).toLocaleString("ar-EG")}`}
                </Text>
                <Text selectable style={styles.feedbackMessage}>{report.message_text}</Text>
                <View style={{ flexDirection: "row-reverse", gap: 14 }}>
                  <TouchableOpacity onPress={async () => {
                    await supabase.rpc("admin_mute_user", { p_user_id: report.reported_user_id, p_hours: 24 });
                    await supabase.rpc("admin_mark_report_read", { p_id: report.id });
                    void loadReports();
                  }}>
                    <Text style={styles.feedbackMeta}>ميوت 24 ساعة</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={async () => {
                    await supabase.rpc("admin_set_banned", { p_user_id: report.reported_user_id, p_banned: true });
                    await supabase.rpc("admin_mark_report_read", { p_id: report.id });
                    void loadReports();
                  }}>
                    <Text style={[styles.feedbackMeta, { color: theme.error }]}>حظر الحساب</Text>
                  </TouchableOpacity>
                  {!report.is_read ? (
                    <TouchableOpacity onPress={async () => {
                      await supabase.rpc("admin_mark_report_read", { p_id: report.id });
                      void loadReports();
                    }}>
                      <Text style={styles.feedbackMeta}>تعليم كمقروء</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ))}
            <Text style={styles.sectionTitle}>المستخدمون</Text>
            <TouchableOpacity style={styles.copyButton} onPress={copyUsers}>
              <Text style={styles.copyButtonText}>
                نسخ قائمة المستخدمين ({users.length})
              </Text>
            </TouchableOpacity>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.hint}>لا يوجد مستخدمون مطابقون.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.userRow}>
            <View style={styles.userInfo}>
              <Text style={styles.username}>
                {item.username}
                {item.is_admin ? " 👑" : ""}
                {item.is_banned ? " 🚫" : ""}
              </Text>
              <Text style={styles.userMeta}>{item.email ?? "-"}</Text>
              <Text style={styles.userMeta}>
                {item.account_type ?? "USER"}
                {item.last_seen_at
                  ? ` · آخر ظهور ${new Date(item.last_seen_at).toLocaleString("ar-EG")}`
                  : ""}
              </Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
              {["USER","MODERATOR","SHOP_OWNER","STREAMER","CONTENT_CREATOR","ADMIN"].map((t) => (
                <TouchableOpacity key={t} onPress={async () => { await supabase.rpc("admin_set_account_type", { p_user_id: item.id, p_type: t }); load(search); }}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: (item.account_type ?? "USER") === t ? "#CC9C53" : "#333" }}>
                  <Text style={{ color: "#fff", fontSize: 10 }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
              {[1,3,7,30,0].map((d) => (
                <TouchableOpacity key={d} onPress={async () => { await supabase.rpc("admin_mute_user_days", { p_user_id: item.id, p_days: d }); load(search); }}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: "#444" }}>
                  <Text style={{ color: "#fff", fontSize: 10 }}>{d === 0 ? "فك الميوت" : `ميوت ${d} يوم`}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {!item.is_admin && (
              <TouchableOpacity
                style={[
                  styles.banButton,
                  item.is_banned ? styles.unbanButton : styles.banButtonActive,
                ]}
                onPress={() => setBanTarget(item)}
              >
                <Text style={styles.banButtonText}>
                  {item.is_banned ? "فك الحظر" : "حظر"}
                </Text>
              </TouchableOpacity>
            )}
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
    container: { flex: 1, backgroundColor: theme.background, padding: 16 },
    center: {
      flex: 1,
      backgroundColor: theme.background,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      gap: 8,
    },
    errorText: { ...TYPOGRAPHY.body, color: theme.error, textAlign: "center" },
    sectionTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right", marginTop: 16, marginBottom: 8 },
  feedbackCard: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 6,
  },
  feedbackUnread: { borderColor: theme.primary },
  feedbackMeta: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
  feedbackMessage: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right", writingDirection: "rtl" },
  hint: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 16,
    },
    cards: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      minWidth: "30%",
      flexGrow: 1,
      alignItems: "center",
    },
    cardValue: { ...TYPOGRAPHY.h2, color: theme.primary },
    cardLabel: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    search: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 14,
      minHeight: 48,
      marginTop: 14,
      color: theme.textPrimary,
      textAlign: "right",
      ...TYPOGRAPHY.body,
    },
    copyButton: {
      backgroundColor: theme.primary,
      borderRadius: 12,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 10,
      marginBottom: 14,
    },
    copyButtonText: { ...TYPOGRAPHY.body, color: theme.onPrimary },
    userRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      marginBottom: 8,
      gap: 10,
    },
    userInfo: { flex: 1, alignItems: "flex-end" },
    username: { ...TYPOGRAPHY.body, color: theme.textPrimary },
    userMeta: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    banButton: {
      borderRadius: 10,
      minHeight: 44,
      paddingHorizontal: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    banButtonActive: { backgroundColor: theme.error },
    unbanButton: { backgroundColor: theme.success },
    banButtonText: { ...TYPOGRAPHY.bodySmall, color: theme.onPrimary },
  });
