// src/screens/admin/AdminAccountOffersScreen.tsx
//
// مراجعة عروض الحسابات قبل النشر: أي عرض جديد بيتحفظ `is_active = false`
// و`review_status = 'pending'`، ومش بيظهر في سوق الحسابات لحد ما حد عنده
// صلاحية shop.accounts.review يقبله. التابين: «طلبات» (مستنية) و«منشور»
// (اتقبلت وظهرت). الحذف بيشيل العرض من عند صاحبه خالص فيقدر ينزل واحد جديد.
//
// العدّاد في لوحة الإدارة لكل مستخدم لوحده: بيتصفّر لصاحب الصلاحية أول ما
// يفتح الشاشة دي (offer_review_mark_seen).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import Toast from "react-native-toast-message";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import { AppNavigationProp } from "../../navigation/types";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { formatDateTime } from "../../lib/format";
import { formatPrice } from "../../constants/currencies";
import {
  AccountOffer,
  approveOffer,
  fetchOffersForReview,
  markOfferReviewSeen,
  removeOfferAsReviewer,
} from "../../services/accountOffers";

type TabKey = "pending" | "published";

export default function AdminAccountOffersScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();

  const [tab, setTab] = useState<TabKey>("pending");
  const [rows, setRows] = useState<AccountOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (which: TabKey) => {
    setLoading(true);
    try {
      setRows(await fetchOffersForReview(which));
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "مقدرتش أقرأ العروض",
        text2: error instanceof Error ? error.message : String(error),
      });
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // بنعيد التحميل كل ما الشاشة ترجع للتركيز: لو رجعت من صفحة التفاصيل بعد
  // قبول أو حذف، العرض بيتشال من اللستة على طول.
  useFocusEffect(
    useCallback(() => {
      void load(tab);
    }, [load, tab]),
  );

  // أول ما الشاشة تتفتح: عدّاد «طلبات جديدة» بيتصفّر لصاحب الصلاحية ده لوحده.
  useEffect(() => {
    void markOfferReviewSeen();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(tab);
    setRefreshing(false);
  }, [load, tab]);

  const approve = useCallback(async (row: AccountOffer) => {
    setBusyId(row.id);
    try {
      await approveOffer(row.id);
      setRows((current) => current.filter((item) => item.id !== row.id));
      Toast.show({ type: "success", text1: "اتنشر العرض" });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "الموافقة فشلت",
        text2: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusyId(null);
    }
  }, []);

  const remove = useCallback((row: AccountOffer) => {
    Alert.alert("حذف العرض", "العرض هيتمسح من عند صاحبه خالص ومش هيشوفه تاني. متأكد؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "امسح",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusyId(row.id);
            try {
              await removeOfferAsReviewer(row);
              setRows((current) => current.filter((item) => item.id !== row.id));
              Toast.show({ type: "success", text1: "العرض اتمسح" });
            } catch (error) {
              Toast.show({
                type: "error",
                text1: "المسح فشل",
                text2: error instanceof Error ? error.message : String(error),
              });
            } finally {
              setBusyId(null);
            }
          })();
        },
      },
    ]);
  }, []);

  return (
    <View style={styles.root}>
      <CustomHeader title="عروض الحسابات" subtitle="قبول أو حذف قبل النشر" canGoBack />

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === "pending" && styles.tabActive]}
          accessibilityRole="button"
          accessibilityState={{ selected: tab === "pending" }}
          onPress={() => setTab("pending")}
        >
          <Text style={[styles.tabText, tab === "pending" && styles.tabTextActive]}>طلبات</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === "published" && styles.tabActive]}
          accessibilityRole="button"
          accessibilityState={{ selected: tab === "published" }}
          onPress={() => setTab("published")}
        >
          <Text style={[styles.tabText, tab === "published" && styles.tabTextActive]}>منشور</Text>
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
              {tab === "pending" ? "مفيش طلبات مستنية المراجعة" : "مفيش عروض منشورة"}
            </Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.9}
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate("AccountOfferDetail", { offerId: item.id, reviewMode: true })
              }
            >
              <View style={styles.cardHead}>
                <Ionicons name="chevron-back" size={18} color={theme.textMuted} />
                <ImageWithFallback uri={item.cover_image_url} style={styles.cover} />
                <View style={styles.cardText}>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.meta}>
                    {formatPrice(item.price, item.currency)} · {formatDateTime(item.created_at)}
                  </Text>
                </View>
              </View>

              {tab === "pending" ? (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.action, styles.danger]}
                    accessibilityRole="button"
                    disabled={busyId === item.id}
                    onPress={() => remove(item)}
                  >
                    <Ionicons name="trash-outline" size={16} color={theme.onError} />
                    <Text style={styles.dangerText}>حذف</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.action, styles.approve]}
                    accessibilityRole="button"
                    disabled={busyId === item.id}
                    onPress={() => void approve(item)}
                  >
                    {busyId === item.id ? (
                      <ActivityIndicator size="small" color={theme.onPrimaryFill} />
                    ) : (
                      <>
                        <Ionicons name="checkmark" size={16} color={theme.onPrimaryFill} />
                        <Text style={styles.approveText}>قبول ونشر</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.action, styles.danger]}
                    accessibilityRole="button"
                    disabled={busyId === item.id}
                    onPress={() => remove(item)}
                  >
                    {busyId === item.id ? (
                      <ActivityIndicator size="small" color={theme.onError} />
                    ) : (
                      <>
                        <Ionicons name="trash-outline" size={16} color={theme.onError} />
                        <Text style={styles.dangerText}>حذف العرض</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </TouchableOpacity>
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
    tabActive: { borderColor: theme.primary, backgroundColor: theme.primaryFill + "1A" },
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
    approve: { backgroundColor: theme.primaryFill },
    approveText: { fontFamily: APP_FONT.bold, fontSize: 13, color: theme.onPrimaryFill },
    danger: { backgroundColor: theme.error },
    dangerText: { fontFamily: APP_FONT.bold, fontSize: 13, color: theme.onError },
  });
