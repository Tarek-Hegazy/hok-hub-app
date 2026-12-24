// src/screens/admin/AdminActivityLogScreen.tsx
//
// سجل نشاط الإدارة: كل عملية إدارية (مين عملها، إيه هي، على إيه، وإمتى).
// القراءة عن طريق دالة السيرفر admin_activity_page اللي بتفلتر بالمستخدم
// ونوع العملية والفترة الزمنية، وأنواع العمليات بتيجي من admin_activity_actions.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { relativeArabic } from "../../utils/relativeTime";
import CustomHeader from "../../components/shared/CustomHeader";

interface ActivityRow {
  id: number;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

interface ActionCount {
  action: string;
  cnt: number;
}

type RangeKey = "all" | "today" | "week" | "month";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "all", label: "الكل" },
  { key: "today", label: "النهاردة" },
  { key: "week", label: "7 أيام" },
  { key: "month", label: "30 يوم" },
];

const ACTION_LABELS: Record<string, string> = {
  "user.ban": "حظر عضو",
  "user.unban": "فك حظر عضو",
  "user.role": "تغيير نوع حساب",
  "user.delete": "حذف عضو",
  "post.delete": "حذف بوست",
  "report.resolve": "حل بلاغ",
  "report.dismiss": "تجاهل بلاغ",
  "word.add": "إضافة كلمة مسيئة",
  "word.delete": "حذف كلمة مسيئة",
  "push.send": "إرسال إشعار",
  "ui.strings": "تعديل نصوص",
  "app.update": "تعديل إصدار التطبيق",
  "settings.update": "تعديل إعدادات",
};

const actionLabel = (value: string): string => ACTION_LABELS[value] ?? value;

const rangeStart = (key: RangeKey): Date | null => {
  const now = new Date();
  if (key === "today") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  if (key === "week") return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (key === "month") return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return null;
};

export default function AdminActivityLogScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [actions, setActions] = useState<ActionCount[]>([]);
  const [range, setRange] = useState<RangeKey>("all");
  const [action, setAction] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const from = rangeStart(range);
    const { data, error: rpcError } = await supabase.rpc("admin_activity_page", {
      p_actor: null,
      p_action: action,
      p_from: from ? from.toISOString() : null,
      p_to: null,
      p_limit: 300,
    });
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setError(null);
    setRows((data ?? []) as ActivityRow[]);
  }, [action, range]);

  const loadActions = useCallback(async () => {
    const { data } = await supabase.rpc("admin_activity_actions");
    setActions((data ?? []) as ActionCount[]);
  }, []);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    void loadActions();
  }, [loadActions]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([load(), loadActions()]);
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        (row.actor_name ?? "").includes(q) ||
        row.action.includes(q) ||
        actionLabel(row.action).includes(q) ||
        (row.target_id ?? "").includes(q),
    );
  }, [rows, search]);

  const renderItem = ({ item }: { item: ActivityRow }) => (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Text style={styles.actor}>{item.actor_name ?? "حساب محذوف"}</Text>
        <Text style={styles.time}>{relativeArabic(item.created_at)}</Text>
      </View>
      <Text style={styles.action}>{actionLabel(item.action)}</Text>
      {item.target_type ? (
        <Text style={styles.target}>
          {item.target_type}
          {item.target_id ? ` · ${item.target_id}` : ""}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomHeader title="سجل النشاط" />
      <View style={styles.filters}>
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="دور باسم الحساب أو العملية"
          placeholderTextColor={theme.textMuted}
          textAlign="right"
        />
        <View style={styles.chipRow}>
          {RANGES.map((item) => {
            const active = range === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setRange(item.key)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[styles.chip, action === null && styles.chipActive]}
            onPress={() => setAction(null)}
          >
            <Text style={[styles.chipText, action === null && styles.chipTextActive]}>
              كل العمليات
            </Text>
          </TouchableOpacity>
          {actions.map((item) => {
            const active = action === item.action;
            return (
              <TouchableOpacity
                key={item.action}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setAction(item.action)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {actionLabel(item.action)} ({item.cnt})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: SPACING.lg }} color={theme.primary} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {error ? `تعذر تحميل السجل: ${error}` : "مفيش عمليات مسجلة في الفترة دي"}
            </Text>
          }
        />
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    filters: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, gap: 8 },
    search: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      backgroundColor: theme.surface,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    chipRow: { flexDirection: "row-reverse", gap: 8 },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      marginLeft: 8,
    },
    chipActive: { backgroundColor: theme.selectedFill },
    chipText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    chipTextActive: { color: theme.onSelectedFill },
    list: { padding: SPACING.md, gap: 10 },
    card: {
      backgroundColor: theme.surface,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      padding: 12,
      gap: 4,
    },
    cardTop: { flexDirection: "row-reverse", justifyContent: "space-between" },
    actor: { ...TYPOGRAPHY.body, color: theme.textPrimary, fontFamily: undefined },
    time: { ...TYPOGRAPHY.caption, color: theme.textMuted },
    action: { ...TYPOGRAPHY.caption, color: theme.primary },
    target: { ...TYPOGRAPHY.caption, color: theme.textMuted, writingDirection: "ltr" },
    empty: {
      ...TYPOGRAPHY.caption,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: SPACING.lg,
    },
  });
