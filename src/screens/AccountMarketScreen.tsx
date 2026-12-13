// src/screens/AccountMarketScreen.tsx
// سوق الحسابات: قائمة عروض الحسابات مع فلترة وInfinite Scroll.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  ScrollView,
  RefreshControl,
} from "react-native";
import { useSelector } from "react-redux";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import { AppNavigationProp } from "../navigation/types";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import { HOK_RANKS } from "../constants/ranks";
import { currencyByCode, formatPrice } from "../constants/currencies";
import {
  AccountOffer,
  fetchAvailableCurrencies,
  fetchMyOffer,
  fetchOffersPage,
} from "../services/accountOffers";

const PAGE_SIZE = 12;
const TOP_RANKS = HOK_RANKS.filter((r) => r.tier_order >= 6);
export const rankNameAr = (key: string) =>
  HOK_RANKS.find((r) => r.rank_key === key)?.name_ar ?? key;

const OfferCard = ({ offer, isMine }: { offer: AccountOffer; isMine: boolean }) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => navigation.navigate("AccountOfferDetail", { offerId: offer.id })}
    >
      <ImageWithFallback uri={offer.cover_image_url} style={styles.cardImage} />
      {isMine && (
        <View style={styles.mineBadge}>
          <Text style={styles.mineBadgeText}>عرضي</Text>
        </View>
      )}
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {offer.title}
        </Text>
        <Text style={styles.cardPrice}>
          {formatPrice(offer.price, offer.currency)}
          {offer.negotiable ? " · قابل للتفاوض" : ""}
        </Text>
        <View style={styles.cardMetaRow}>
          <Text style={styles.cardMeta}>{rankNameAr(offer.rank_key)}</Text>
          <Text style={styles.cardMeta}>{offer.skins_count} سكين</Text>
          <View style={styles.viewsRow}>
            <Ionicons name="eye-outline" size={14} color={theme.textMuted} />
            <Text style={styles.cardMeta}>{offer.views_count}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default function AccountMarketScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  const userId = useSelector((s: RootState) => s.auth.session?.user?.id ?? null);

  const [offers, setOffers] = useState<AccountOffer[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [myOfferId, setMyOfferId] = useState<string | null>(null);
  const [loginModal, setLoginModal] = useState(false);

  const [currencies, setCurrencies] = useState<string[]>([]);
  const [currency, setCurrency] = useState<string | null>(null);
  const [rankKey, setRankKey] = useState<string | null>(null);
  const [maxPriceText, setMaxPriceText] = useState("");
  const filtersRef = useRef({ currency, rankKey, maxPriceText });
  filtersRef.current = { currency, rankKey, maxPriceText };

  const loadPage = useCallback(async (nextPage: number, replace: boolean) => {
    const f = filtersRef.current;
    const maxPrice = parseFloat(f.maxPriceText.replace(/[^0-9.]/g, ""));
    try {
      const { offers: rows, hasMore: more } = await fetchOffersPage(nextPage, PAGE_SIZE, {
        currency: f.currency,
        rankKey: f.rankKey,
        maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : null,
      });
      setOffers((prev) => (replace ? rows : [...prev, ...rows]));
      setPage(nextPage);
      setHasMore(more);
    } catch {
      Toast.show({ type: "error", text1: "فشل تحميل العروض", text2: "حاول مرة أخرى" });
    }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    await loadPage(0, true);
    setLoading(false);
  }, [loadPage]);

  useFocusEffect(
    useCallback(() => {
      reload();
      fetchAvailableCurrencies().then(setCurrencies).catch(() => {});
      if (userId) {
        fetchMyOffer(userId)
          .then((mine) => setMyOfferId(mine?.id ?? null))
          .catch(() => {});
      } else {
        setMyOfferId(null);
      }
    }, [reload, userId])
  );

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency, rankKey]);

  const onEndReached = async () => {
    if (loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    await loadPage(page + 1, false);
    setLoadingMore(false);
  };

  const onFabPress = () => {
    if (!userId) {
      setLoginModal(true);
      return;
    }
    navigation.navigate("AccountOfferForm");
  };

  const chip = (label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.filtersBox}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {chip("كل العملات", currency === null, () => setCurrency(null))}
            {currencies.map((code) =>
              chip(currencyByCode(code).nameAr, currency === code, () =>
                setCurrency(currency === code ? null : code)
              )
            )}
          </View>
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {chip("كل الرانكات", rankKey === null, () => setRankKey(null))}
            {TOP_RANKS.map((r) =>
              chip(r.name_ar, rankKey === r.rank_key, () =>
                setRankKey(rankKey === r.rank_key ? null : r.rank_key)
              )
            )}
          </View>
        </ScrollView>
        <View style={styles.priceRow}>
          <TextInput
            style={styles.priceInput}
            placeholder="أقصى سعر"
            placeholderTextColor={theme.placeholder}
            keyboardType="numeric"
            value={maxPriceText}
            onChangeText={setMaxPriceText}
            onSubmitEditing={reload}
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.applyButton} onPress={reload}>
            <Text style={styles.applyButtonText}>تطبيق</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={theme.primary} size="large" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={offers}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <OfferCard offer={item} isMine={item.id === myOfferId} />
          )}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await reload();
                setRefreshing(false);
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              لا توجد عروض مطابقة حاليًا. كن أول من يعرض حسابه للبيع.
            </Text>
          }
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 16 }} />
            ) : null
          }
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={onFabPress} activeOpacity={0.9}>
        <Ionicons name={myOfferId ? "create-outline" : "add"} size={22} color={theme.onPrimary} />
        <Text style={styles.fabText}>{myOfferId ? "تعديل عرضي" : "إضافة حسابي"}</Text>
      </TouchableOpacity>

      <ConfirmationModal
        visible={loginModal}
        title="تسجيل الدخول مطلوب"
        message="عرض حساب للبيع يتطلب تسجيل دخول أولًا."
        confirmText="تسجيل الدخول"
        cancelText="إلغاء"
        onCancel={() => setLoginModal(false)}
        onConfirm={() => {
          setLoginModal(false);
          navigation.navigate("Login");
        }}
      />
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    filtersBox: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 8,
      gap: 8,
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    chipsRow: { flexDirection: "row", gap: 8, paddingEnd: 8 },
    chip: {
      minHeight: 36,
      justifyContent: "center",
      paddingHorizontal: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    chipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    chipText: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary },
    chipTextActive: { color: theme.onPrimary, fontFamily: APP_FONT.bold },
    priceRow: { flexDirection: "row", gap: 8 },
    priceInput: {
      flex: 1,
      minHeight: 44,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      backgroundColor: theme.inputBackground,
      borderRadius: 12,
      paddingHorizontal: 14,
      color: theme.textPrimary,
      textAlign: "right",
      ...TYPOGRAPHY.body,
    },
    applyButton: {
      minHeight: 44,
      paddingHorizontal: 20,
      borderRadius: 12,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    applyButtonText: { ...TYPOGRAPHY.body, color: theme.onPrimary, fontFamily: APP_FONT.bold },
    listContent: { padding: 16, paddingBottom: 96 },
    columnWrapper: { gap: 12 },
    card: {
      flex: 1,
      maxWidth: "48.5%",
      marginBottom: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    cardImage: { width: "100%", height: 110 },
    mineBadge: {
      position: "absolute",
      top: 8,
      start: 8,
      backgroundColor: theme.primary,
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    mineBadgeText: { ...TYPOGRAPHY.chip, color: theme.onPrimary, fontFamily: APP_FONT.bold },
    cardBody: { padding: 10, gap: 4 },
    cardTitle: { ...TYPOGRAPHY.body, color: theme.textPrimary, fontFamily: APP_FONT.bold },
    cardPrice: { ...TYPOGRAPHY.bodySmall, color: theme.primary, fontFamily: APP_FONT.bold },
    cardMetaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 8,
    },
    cardMeta: { ...TYPOGRAPHY.caption, color: theme.textMuted },
    viewsRow: { flexDirection: "row", alignItems: "center", gap: 3 },
    emptyText: {
      ...TYPOGRAPHY.body,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: 48,
      paddingHorizontal: 24,
    },
    fab: {
      position: "absolute",
      bottom: 20,
      end: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 52,
      paddingHorizontal: 18,
      borderRadius: 26,
      backgroundColor: theme.primary,
      elevation: 6,
    },
    fabText: { ...TYPOGRAPHY.body, color: theme.onPrimary, fontFamily: APP_FONT.bold },
  });
