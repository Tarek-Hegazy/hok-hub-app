import React, { useCallback, useEffect, useState } from "react";
import { formatDateTime } from "../../lib/format";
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
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";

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
  data_request: "طلب نسخة بيانات",
};

export default function AdminMessagesScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [messages, setMessages] = useState<AdminFeedback[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc("admin_list_feedback", { p_limit: 100 });
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setError(null);
    setMessages((data ?? []) as AdminFeedback[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const markRead = async (item: AdminFeedback) => {
    if (item.is_read) return;
    setMessages((current) =>
      current.map((row) => (row.id === item.id ? { ...row, is_read: true } : row))
    );
    await supabase.rpc("admin_mark_feedback_read", { p_id: item.id });
  };

  const unread = messages.filter((item) => !item.is_read).length;

  return (
    <View style={styles.container}>
      <CustomHeader
        title="رسائل التطبيق"
        subtitle={unread > 0 ? `${unread} جديدة من ${messages.length}` : `${messages.length} رسالة`}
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
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<Text style={styles.hint}>لا توجد رسائل بعد.</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, !item.is_read && styles.cardUnread]}
              onPress={() => void markRead(item)}
              accessibilityRole="button"
            >
              <View style={styles.topRow}>
                <View style={[styles.typeChip, !item.is_read && styles.typeChipUnread]}>
                  <Text style={styles.typeChipText}>
                    {FEEDBACK_LABELS[item.category] ?? item.category}
                  </Text>
                </View>
                {!item.is_read ? <View style={styles.dot} /> : null}
                <Text style={styles.date}>
                  {formatDateTime(item.created_at)}
                </Text>
              </View>
              <Text style={styles.sender}>
                {item.username ?? "زائر"}
                {item.contact_email ? ` · ${item.contact_email}` : ""}
              </Text>
              <Text selectable style={styles.message}>
                {item.message}
              </Text>
            </TouchableOpacity>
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
    typeChip: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
    },
    typeChipUnread: { borderColor: theme.goldBorder },
    typeChipText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    dot: { width: 8, height: 8, borderRadius: RADIUS.pill, backgroundColor: theme.error },
    date: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "left", flex: 1 },
    sender: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    message: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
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
