import React, { useCallback, useEffect, useState } from "react";
import { formatDateTime } from "../../lib/format";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Linking,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { showAppAlert } from "../../lib/appAlert";
import {
  FEEDBACK_BUCKET,
  collectFeedbackImagePaths,
  createFeedbackImageUrl,
} from "../../lib/feedbackImage";
import CustomHeader from "../../components/shared/CustomHeader";

interface AdminFeedback {
  id: string;
  category: string;
  message: string;
  contact_email: string | null;
  username: string | null;
  is_read: boolean;
  created_at: string;
  image_path: string | null;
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
  const [busyId, setBusyId] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc("admin_list_feedback", { p_limit: 100 });
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setError(null);
    const rows = (data ?? []) as AdminFeedback[];
    setMessages(rows);
    // الباكت خاص: بنطلب لينك موقّع لكل صورة عشان تتعرض.
    const entries = await Promise.all(
      rows
        .filter((row) => !!row.image_path)
        .map(
          async (row) => [row.id, await createFeedbackImageUrl(row.image_path as string)] as const,
        ),
    );
    setSignedUrls(
      entries.reduce<Record<string, string>>((acc, [id, url]) => {
        if (url) acc[id] = url;
        return acc;
      }, {}),
    );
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
      current.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)),
    );
    await supabase.rpc("admin_mark_feedback_read", { p_id: item.id });
  };

  const confirmDelete = (item: AdminFeedback) => {
    showAppAlert("حذف الرسالة", "ستُحذف الرسالة، وإذا كانت بها صورة ستُمسح من التخزين أيضًا.", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: async () => {
          setBusyId(item.id);
          const { data, error: rpcError } = await supabase.rpc("admin_delete_feedback", {
            p_ids: [item.id],
          });
          if (rpcError) {
            Toast.show({ type: "error", text1: "فشل الحذف", text2: rpcError.message });
            setBusyId(null);
            return;
          }
          // الدالة بترجّع مسارات الصور اللي بقت من غير صف: بنمسحها من الـstorage.
          const removedPaths = collectFeedbackImagePaths(data);
          if (removedPaths.length > 0) {
            const { error: storageError } = await supabase.storage
              .from(FEEDBACK_BUCKET)
              .remove(removedPaths);
            if (storageError) {
              Toast.show({
                type: "error",
                text1: "الرسالة اتحذفت",
                text2: `الصورة مااتمسحتش: ${storageError.message}`,
              });
            }
          }
          await load();
          setBusyId(null);
          Toast.show({ type: "success", text1: "اتحذفت" });
        },
      },
    ]);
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
                <Text style={styles.date}>{formatDateTime(item.created_at)}</Text>
              </View>
              <Text style={styles.sender}>
                {item.username ?? "زائر"}
                {item.contact_email ? ` · ${item.contact_email}` : ""}
              </Text>
              <Text selectable style={styles.message}>
                {item.message}
              </Text>

              {item.image_path ? (
                signedUrls[item.id] ? (
                  <TouchableOpacity
                    style={styles.imageRow}
                    onPress={() => void Linking.openURL(signedUrls[item.id])}
                    accessibilityRole="button"
                    accessibilityLabel="افتح الصورة المرفقة"
                  >
                    <Image source={{ uri: signedUrls[item.id] }} style={styles.imageThumb} />
                    <View style={styles.imageText}>
                      <Text style={styles.imageTitle}>صورة مرفقة</Text>
                      <Text style={styles.imageHint}>اضغط لفتحها بالحجم الكامل</Text>
                    </View>
                    <Ionicons name="open-outline" size={15} color={theme.primary} />
                  </TouchableOpacity>
                ) : (
                  <View style={styles.imageRow}>
                    <Ionicons name="image-outline" size={15} color={theme.textMuted} />
                    <Text style={styles.imageHint}>صورة مرفقة — الرابط غير متاح الآن</Text>
                  </View>
                )
              ) : null}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => confirmDelete(item)}
                  disabled={busyId === item.id}
                  accessibilityRole="button"
                  accessibilityLabel="احذف الرسالة"
                >
                  {busyId === item.id ? (
                    <ActivityIndicator size="small" color={theme.error} />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={14} color={theme.error} />
                      <Text style={styles.deleteText}>حذف</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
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
    content: { padding: SPACING.lg, paddingTop: SCREEN_TOP_GAP },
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
    imageRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      padding: 6,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    imageThumb: { width: 52, height: 52, borderRadius: RADIUS.sm },
    imageText: { flex: 1 },
    imageTitle: { ...TYPOGRAPHY.caption, color: theme.textPrimary, textAlign: "right" },
    imageHint: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    actionRow: { flexDirection: "row-reverse", justifyContent: "flex-start" },
    deleteButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      minHeight: 36,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
      backgroundColor: theme.errorWash,
    },
    deleteText: { ...TYPOGRAPHY.caption, color: theme.error },
    hint: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: SPACING.xl,
    },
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
