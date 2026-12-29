// src/screens/admin/AdminAppErrorsScreen.tsx
//
// كرت «الأخطاء» في لوحة الأدمن: قايمة الأخطاء اللي التطبيق سجّلها بنفسه في
// جدول app_errors (كراشات وأخطاء غير معالجة)، مع تفاصيل كل خطأ وحذف.
//
// القراءة والحذف عن طريق دوال السيرفر الموجودة:
// admin_list_app_errors / admin_delete_app_errors. الحذف بيرجّع مسارات الصور
// اللي اتشالت، وبعدها بنمسح الصور نفسها من الـstorage (bucket: error-shots).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { showAppAlert } from "../../lib/appAlert";
import { relativeArabic } from "../../utils/relativeTime";
import CustomHeader from "../../components/shared/CustomHeader";

const SCREENSHOT_BUCKET = "error-shots";
const LIST_LIMIT = 100;

interface AppErrorRow {
  id: string;
  source: string | null;
  error_type: string | null;
  error_message: string | null;
  error_stack: string | null;
  component_stack: string | null;
  screen: string | null;
  app_version: string | null;
  platform: string | null;
  device_info: string | null;
  connection_state: string | null;
  screenshot_path: string | null;
  created_at: string;
}

const TYPE_LABELS: Record<string, string> = {
  react: "كراش رندر",
  js: "خطأ JS",
  js_fatal: "خطأ قاتل",
  window_error: "خطأ غير معالج",
  unhandled_rejection: "Promise مرفوض",
};

const typeLabel = (value: string | null): string => (value ? (TYPE_LABELS[value] ?? value) : "خطأ");

const sourceLabel = (value: string | null): string => (value === "manual" ? "بلاغ يدوي" : "تلقائي");

export default function AdminAppErrorsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [rows, setRows] = useState<AppErrorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc("admin_list_app_errors", {
      p_limit: LIST_LIMIT,
    });
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setError(null);
    setRows((data ?? []) as AppErrorRow[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const copyStack = async (row: AppErrorRow) => {
    const text = [row.error_message, row.error_stack, row.component_stack]
      .filter(Boolean)
      .join("\n\n");
    await Clipboard.setStringAsync(text);
    Toast.show({ type: "success", text1: "اتنسخ", text2: "نص الخطأ والـstack" });
  };

  const openScreenshot = async (row: AppErrorRow) => {
    if (!row.screenshot_path) return;
    const cached = signedUrls[row.id];
    if (cached) return;
    const { data, error: signError } = await supabase.storage
      .from(SCREENSHOT_BUCKET)
      .createSignedUrl(row.screenshot_path, 60 * 60);
    if (signError || !data?.signedUrl) {
      Toast.show({ type: "error", text1: "تعذر فتح الصورة", text2: signError?.message ?? "" });
      return;
    }
    setSignedUrls((prev) => ({ ...prev, [row.id]: data.signedUrl }));
  };

  const confirmDelete = (row: AppErrorRow) => {
    showAppAlert("حذف الخطأ", "سيُحذف الصف من السجل، وإذا كانت به صورة ستُمسح من التخزين أيضًا.", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: async () => {
          setBusyId(row.id);
          const { data, error: rpcError } = await supabase.rpc("admin_delete_app_errors", {
            p_ids: [row.id],
          });
          if (rpcError) {
            Toast.show({ type: "error", text1: "فشل الحذف", text2: rpcError.message });
            setBusyId(null);
            return;
          }
          // الدالة بترجّع مسارات الصور اللي بقت من غير صف: بنمسحها من الـstorage.
          const removedPaths = (data ?? []) as string[];
          if (removedPaths.length > 0) {
            const { error: storageError } = await supabase.storage
              .from(SCREENSHOT_BUCKET)
              .remove(removedPaths);
            if (storageError) {
              Toast.show({
                type: "error",
                text1: "الصف اتحذف",
                text2: `الصورة مااتمسحتش: ${storageError.message}`,
              });
            }
          }
          if (expandedId === row.id) setExpandedId(null);
          await load();
          setBusyId(null);
          Toast.show({ type: "success", text1: "اتحذف" });
        },
      },
    ]);
  };

  const renderRow = ({ item }: { item: AppErrorRow }) => {
    const expanded = expandedId === item.id;
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        accessibilityRole="button"
        onPress={() => {
          setExpandedId(expanded ? null : item.id);
          if (!expanded) void openScreenshot(item);
        }}
        style={styles.card}
      >
        <View style={styles.topRow}>
          <View style={styles.typePill}>
            <Text style={styles.typePillText}>{typeLabel(item.error_type)}</Text>
          </View>
          <Text style={styles.date}>{relativeArabic(item.created_at)}</Text>
          <Ionicons
            name={expanded ? "chevron-up-outline" : "chevron-down-outline"}
            size={16}
            color={theme.textMuted}
          />
        </View>

        <Text style={styles.message} numberOfLines={expanded ? undefined : 2} selectable={expanded}>
          {item.error_message ?? "بدون رسالة"}
        </Text>

        <Text style={styles.meta}>
          {[
            item.screen ?? "شاشة غير معروفة",
            item.app_version ? `إصدار ${item.app_version}` : null,
            item.platform,
            sourceLabel(item.source),
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>

        {expanded ? (
          <View style={styles.details}>
            {item.connection_state ? (
              <>
                <Text style={styles.detailLabel}>حالة الاتصال</Text>
                <Text style={styles.codeLine} selectable>
                  {item.connection_state}
                </Text>
              </>
            ) : null}
            {item.device_info ? (
              <>
                <Text style={styles.detailLabel}>الجهاز</Text>
                <Text style={styles.codeLine} selectable>
                  {item.device_info}
                </Text>
              </>
            ) : null}
            {item.error_stack ? (
              <ScrollView style={styles.stackBox} nestedScrollEnabled>
                <Text style={styles.stackText} selectable>
                  {item.error_stack}
                </Text>
              </ScrollView>
            ) : null}
            {item.component_stack ? (
              <>
                <Text style={styles.detailLabel}>Component stack</Text>
                <Text style={styles.codeLine} selectable>
                  {item.component_stack}
                </Text>
              </>
            ) : null}
            {item.screenshot_path && signedUrls[item.id] ? (
              <Image
                source={{ uri: signedUrls[item.id] }}
                style={styles.screenshot}
                resizeMode="contain"
              />
            ) : item.screenshot_path ? (
              <Text style={styles.detailLine}>الصورة بتحمّل…</Text>
            ) : null}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.pill}
                accessibilityRole="button"
                onPress={() => void copyStack(item)}
              >
                <Ionicons name="copy-outline" size={14} color={theme.textPrimary} />
                <Text style={styles.pillText}>نسخ التفاصيل</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, styles.dangerPill]}
                accessibilityRole="button"
                disabled={busyId === item.id}
                onPress={() => confirmDelete(item)}
              >
                <Ionicons name="trash-outline" size={14} color={theme.error} />
                <Text style={[styles.pillText, styles.dangerText]}>
                  {busyId === item.id ? "بيحذف…" : "حذف"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </TouchableOpacity>
    );
  };

  const atLimit = rows.length >= LIST_LIMIT;

  return (
    <View style={styles.container}>
      <CustomHeader
        title="الأخطاء"
        subtitle={
          rows.length > 0 ? `${rows.length}${atLimit ? "+" : ""} خطأ مسجّل` : "سجل أخطاء التطبيق"
        }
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
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="checkmark-circle-outline" size={34} color={theme.textMuted} />
              <Text style={styles.emptyText}>لا توجد أخطاء مسجلة</Text>
              <Text style={styles.emptyHint}>
                أي كراش أو خطأ غير معالج في التطبيق هيظهر هنا لوحده.
              </Text>
            </View>
          }
          renderItem={renderRow}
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
    topRow: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    typePill: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
    },
    typePillText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    date: { ...TYPOGRAPHY.caption, color: theme.textMuted, flex: 1, textAlign: "left" },
    message: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    meta: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    details: { gap: 6, marginTop: 4 },
    detailLine: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    // عناوين التفاصيل سطر لوحده، والقيم التقنية (JSON / stacks) بتتقرأ LTR
    // وإلا النقطتين والأقواس بتتقلب في العرض العربي.
    detailLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    codeLine: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "left",
      writingDirection: "ltr",
    },
    stackBox: {
      maxHeight: 160,
      backgroundColor: theme.surfaceElevated,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      padding: SPACING.sm,
    },
    stackText: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      textAlign: "left",
      writingDirection: "ltr",
    },
    screenshot: {
      width: "100%",
      height: 220,
      borderRadius: RADIUS.md,
      backgroundColor: theme.surfaceElevated,
    },
    actions: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.sm, marginTop: 2 },
    pill: {
      minHeight: 36,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surfaceElevated,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    pillText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    dangerPill: { backgroundColor: theme.errorWash, borderColor: theme.errorBorder },
    dangerText: { color: theme.error },
    emptyBox: { alignItems: "center", gap: SPACING.sm, marginTop: SPACING.xxxl },
    emptyText: { ...TYPOGRAPHY.h3, color: theme.textPrimary, textAlign: "center" },
    emptyHint: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "center" },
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
