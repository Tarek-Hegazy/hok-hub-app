// src/screens/admin/AdminAccountOffersScreen.tsx
//
// مراجعة عروض الحسابات قبل النشر: أي عرض جديد بيتحفظ `is_active = false`
// ومش بيظهر في سوق الحسابات لحد ما حد عنده صلاحية shop.accounts.review
// يوافق عليه. الرفض بيحذف العرض نهائيًا (صاحبه يقدر ينزله تاني).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import { formatDateTime } from "../../lib/format";

interface OfferRow {
  id: string;
  title: string;
  price: number;
  currency: string;
  cover_image_url: string | null;
  is_active: boolean;
  created_at: string;
  owner_id: string;
}

export default function AdminAccountOffersScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<"pending" | "published">("pending");
  const [rows, setRows] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (which: "pending" | "published") => {
    setLoading(true);
    const { data, error } = await supabase
      .from("account_offers")
      .select("id,title,price,currency,cover_image_url,is_active,created_at,owner_id")
      .eq("is_active", which === "published")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      Toast.show({ type: "error", text1: "مقدرتش أقرأ العروض", text2: error.message });
      setRows([]);
    } else {
      setRows((data ?? []) as OfferRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(tab);
  }, [load, tab]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(tab);
    setRefreshing(false);
  }, [load, tab]);

  const approve = useCallback(async (row: OfferRow) => {
    setBusyId(row.id);
    const { error } = await supabase
      .from("account_offers")
      .update({ is_active: true })
      .eq("id", row.id);
    setBusyId(null);
    if (error) {
      Toast.show({ type: "error", text1: "الموافقة فشلت", text2: error.message });
      return;
    }
    setRows((current) => current.filter((item) => item.id !== row.id));
    Toast.show({ type: "success", text1: "اتنشر العرض" });
  }, []);

  const reject = useCallback((row: OfferRow) => {
    Alert.alert("رفض العرض", "العرض هيتمسح نهائيًا. متأكد؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "ارفض وامسح",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusyId(row.id);
            const { error } = await supabase.from("account_offers").delete().eq("id", row.id);
            setBusyId(null);
            if (error) {
              Toast.show({ type: "error", text1: "المسح فشل", text2: error.message });
              return;
            }
            setRows((current) => current.filter((item) => item.id !== row.id));
            Toast.show({ type: "success", text1: "العرض اترفض واتمسح" });
          })();
        },
      },
    ]);
  }, []);

  return (
    <View style={styles.root}>
      <CustomHeader title="مراجعة عروض الحسابات" subtitle="موافقة أو رفض قبل النشر" canGoBack />

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === "published" && styles.tabActive]}
          accessibilityRole="button"
          accessibilityState={{ selected: tab === "published" }}
          onPress={() => setTab("published")}
        >
          <Text style={[styles.tabText, tab === "published" && styles.tabTextActive]}>
            المنشورة
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === "pending" && styles.tabActive]}
          accessibilityRole="button"
          accessibilityState={{ selected: tab === "pending" }}
          onPress={() => setTab("pending")}
        >
          <Text style={[styles.tabText, tab === "pending" && styles.tabTextActive]}>
            بانتظار المراجعة
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 32 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === "pending" ? "مفيش عروض مستنية المراجعة" : "مفيش عروض منشورة"}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHead}>
                {item.cover_image_url ? (
                  <Image source={{ uri: item.cover_image_url }} style={styles.cover} />
                ) : (
                  <View style={[styles.cover, styles.coverEmpty]}>
                    <Ionicons name="image-outline" size={20} color={theme.textMuted} />
                  </View>
                )}
                <View style={styles.cardText}>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.meta}>
                    {item.price} {item.currency} · {formatDateTime(item.created_at)}
                  </Text>
                </View>
              </View>

              {tab === "pending" ? (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.action, styles.reject]}
                    accessibilityRole="button"
                    disabled={busyId === item.id}
                    onPress={() => reject(item)}
                  >
                    <Ionicons name="close" size={16} color={theme.onError} />
                    <Text style={styles.rejectText}>رفض</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.action, styles.approve]}
                    accessibilityRole="button"
                    disabled={busyId === item.id}
                    onPress={() => void approve(item)}
                  >
                    {busyId === item.id ? (
                      <ActivityIndicator size="small" color={theme.onPrimary} />
                    ) : (
                      <>
                        <Ionicons name="checkmark" size={16} color={theme.onPrimary} />
                        <Text style={styles.approveText}>موافقة ونشر</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    tabs: {
      flexDirection: "row-reverse",
      gap: 8,
      paddingHorizontal: SPACING.md,
      paddingTop: SPACING.sm,
    },
    tab: {
      flex: 1,
      minHeight: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.md ?? 12,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    tabActive: { borderColor: theme.primary, backgroundColor: theme.primary + "1A" },
    tabText: {
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    tabTextActive: { color: theme.primary, fontFamily: APP_FONT.semibold },
    list: { padding: SPACING.md, gap: 12 },
    empty: {
      ...TYPOGRAPHY.body,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: 40,
      writingDirection: "rtl",
    },
    card: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.md ?? 12,
      backgroundColor: theme.surface,
      padding: 12,
      gap: 10,
    },
    cardHead: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
    cover: { width: 52, height: 52, borderRadius: 10, backgroundColor: theme.surfaceElevated },
    coverEmpty: { alignItems: "center", justifyContent: "center" },
    cardText: { flex: 1, gap: 4 },
    title: {
      fontFamily: APP_FONT.semibold,
      fontSize: 14,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    meta: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    actions: { flexDirection: "row-reverse", gap: 8 },
    action: {
      flex: 1,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.sm ?? 10,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    approve: { backgroundColor: theme.primary },
    approveText: { fontFamily: APP_FONT.bold, fontSize: 13, color: theme.onPrimary },
    reject: { backgroundColor: theme.error },
    rejectText: { fontFamily: APP_FONT.bold, fontSize: 13, color: theme.onError },
  });
