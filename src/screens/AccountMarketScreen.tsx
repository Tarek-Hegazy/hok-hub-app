// src/screens/AccountMarketScreen.tsx
// سوق الحسابات: قائمة عروض الحسابات مع فلترة وInfinite Scroll.
// الفلترة صف واحد زي شاشة الأبطال: كل فلتر زرار يفتح Bottom Sheet.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  TouchableWithoutFeedback,
} from "react-native";
import { useSelector } from "react-redux";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { subscribeReconnect } from "../lib/reconnectBus";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { AccountsSkeleton, LoadingSkeleton } from "../components/shared/ScreenSkeletons";
import LoadErrorState from "../components/shared/LoadErrorState";
import PartnerDisclaimer from "../components/shared/PartnerDisclaimer";
import { isDarkTheme, ThemeColors } from "../theme/theme";
import useBottomActionOffset from "../hooks/useBottomActionOffset";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import { AppNavigationProp } from "../navigation/types";
import { BlurView } from "expo-blur";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import ToastAwareModal from "../components/shared/ToastAwareModal";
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
      {!!offer.owner_username && (
        <View style={styles.ownerChip}>
          <OwnerIdentityRow
            ownerId={offer.owner_id}
            username={offer.owner_username}
            avatarUrl={offer.owner_avatar_url}
            accountType={offer.owner_account_type}
            size={28}
            onImage
            maxNameWidth={90}
          />
        </View>
      )}
      {isMine && (
        <View style={styles.mineBadge}>
          <Text style={styles.mineBadgeText}>عرضي</Text>
        </View>
      )}
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {offer.title}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.cardPrice}>{formatPrice(offer.price, offer.currency)}</Text>
          {!!offer.negotiable && <Text style={styles.negotiableChip}>تفاوض</Text>}
        </View>
        <PartnerDisclaimer compact />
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

// عرضي اللي لسه مستني المراجعة: صورة العرض ببلور خفيف + شيب «قيد المراجعة».
// ظاهر لصاحبه بس (RLS بتسمح له يقرأ عرضه حتى لو مش منشور)، وبيتنشر على طول
// أول ما المراجع يقبله.
const PendingOfferCard = ({ offer }: { offer: AccountOffer }) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  // نفس كارت العرض العادي بالظبط (نفس المقاس والشكل وهو في الشبكة مع باقي
  // العروض). الفرق بس: بلور خفيف على الصورة، شيب «قيد المراجعة»، وسطر بيوضّح
  // إن العرض ظاهر لصاحبه لوحده لحد ما يتم قبوله.
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => navigation.navigate("AccountOfferDetail", { offerId: offer.id })}
    >
      <View>
        <ImageWithFallback uri={offer.cover_image_url} style={styles.cardImage} />
        <BlurView
          intensity={14}
          tint={isDarkTheme(theme) ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.pendingOverlay} pointerEvents="none">
          <View style={styles.pendingChip}>
            <Ionicons name="time-outline" size={13} color={theme.onPrimaryFill} />
            <Text style={styles.pendingChipText}>قيد المراجعة</Text>
          </View>
        </View>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2} ellipsizeMode="tail">
          {offer.title}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.cardPrice}>{formatPrice(offer.price, offer.currency)}</Text>
          {!!offer.negotiable && <Text style={styles.negotiableChip}>تفاوض</Text>}
        </View>
        <Text style={styles.pendingMeta} numberOfLines={1} ellipsizeMode="tail">
          عرضك ظاهر لك بس · هيتنشر أول ما يتم قبوله
        </Text>
        <View style={styles.cardMetaRow}>
          <Text style={styles.cardMeta} numberOfLines={1}>
            {rankNameAr(offer.rank_key)}
          </Text>
          <Text style={styles.cardMeta} numberOfLines={1}>
            {offer.skins_count} سكين
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

interface RangeSheetProps {
  visible: boolean;
  title: string;
  minLabel: string;
  maxLabel: string;
  initialMin: string;
  initialMax: string;
  onClose: () => void;
  onApply: (min: string, max: string) => void;
}

const RangeSheet = ({
  visible,
  title,
  minLabel,
  maxLabel,
  initialMin,
  initialMax,
  onClose,
  onApply,
}: RangeSheetProps) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [min, setMin] = useState(initialMin);
  const [max, setMax] = useState(initialMax);

  useEffect(() => {
    if (visible) {
      setMin(initialMin);
      setMax(initialMax);
    }
  }, [visible, initialMin, initialMax]);

  return (
    <ToastAwareModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.sheetOverlay}>
          <TouchableWithoutFeedback>
            <View style={styles.sheetBox}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>{title}</Text>
                <TouchableOpacity
                  style={styles.sheetClose}
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="إغلاق"
                >
                  <Ionicons name="close" size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>
              <View style={styles.rangeRow}>
                <View style={styles.rangeField}>
                  <Text style={styles.rangeLabel}>{minLabel}</Text>
                  <TextInput
                    style={styles.rangeInput}
                    placeholder="0"
                    placeholderTextColor={theme.placeholder}
                    keyboardType="numeric"
                    value={min}
                    onChangeText={setMin}
                  />
                </View>
                <View style={styles.rangeField}>
                  <Text style={styles.rangeLabel}>{maxLabel}</Text>
                  <TextInput
                    style={styles.rangeInput}
                    placeholder="بدون حد"
                    placeholderTextColor={theme.placeholder}
                    keyboardType="numeric"
                    value={max}
                    onChangeText={setMax}
                  />
                </View>
              </View>
              <View style={styles.sheetButtons}>
                <TouchableOpacity
                  style={styles.sheetClearButton}
                  onPress={() => {
                    onApply("", "");
                    onClose();
                  }}
                >
                  <Text style={styles.sheetClearText}>مسح</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.sheetApplyButton}
                  onPress={() => {
                    onApply(min, max);
                    onClose();
                  }}
                >
                  <Text style={styles.sheetApplyText}>تطبيق</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </ToastAwareModal>
  );
};

interface ListSheetProps {
  visible: boolean;
  title: string;
  items: { label: string; value: string | null }[];
  selectedValue: string | null;
  onClose: () => void;
  onSelect: (value: string | null) => void;
}

const ListSheet = ({ visible, title, items, selectedValue, onClose, onSelect }: ListSheetProps) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  return (
    <ToastAwareModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.sheetOverlay}>
          <TouchableWithoutFeedback>
            <View style={styles.sheetBox}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>{title}</Text>
                <TouchableOpacity style={styles.sheetClose} onPress={onClose}>
                  <Ionicons name="close" size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>
              <View style={styles.listGrid}>
                {items.map((item) => {
                  const active = item.value === selectedValue;
                  return (
                    <TouchableOpacity
                      key={item.label}
                      style={[styles.listItem, active && styles.listItemActive]}
                      onPress={() => {
                        onSelect(item.value);
                        onClose();
                      }}
                    >
                      <Text style={[styles.listItemText, active && styles.listItemTextActive]}>
                        {item.label}
                      </Text>
                      {active && <Ionicons name="checkmark" size={16} color={theme.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </ToastAwareModal>
  );
};

const parseNum = (text: string): number | null => {
  const n = parseFloat(text.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const rangeLabel = (name: string, min: string, max: string): string => {
  const lo = parseNum(min);
  const hi = parseNum(max);
  if (lo != null && hi != null) return `${lo} - ${hi}`;
  if (lo != null) return `من ${lo}`;
  if (hi != null) return `حتى ${hi}`;
  return name;
};

export default function AccountMarketScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  // الزر العايم فوق شريط التابات وبار الجيستشر مع بعض.
  const fabOffset = useBottomActionOffset(20);
  const navigation = useNavigation<AppNavigationProp>();
  const userId = useSelector((s: RootState) => s.auth.session?.user?.id ?? null);

  const [offers, setOffers] = useState<AccountOffer[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const isConnected = useNetworkStatus();
  const [refreshing, setRefreshing] = useState(false);
  const [myOfferId, setMyOfferId] = useState<string | null>(null);
  // عرضي أنا: لو لسه مستني مراجعة بيظهر فوق الشبكة ببلور و«قيد المراجعة».
  const [myOffer, setMyOffer] = useState<AccountOffer | null>(null);
  const [loginModal, setLoginModal] = useState(false);

  // عرض صاحب الحساب دايمًا أول واحد في الشبكة — مستني المراجعة أو منشور —
  // وفي نفس الصف مع باقي العروض، مهما كان ترتيب السورت ومهما نزل بعده عروض.
  const gridOffers = useMemo(
    () => (myOffer ? [myOffer, ...offers.filter((row) => row.id !== myOffer.id)] : offers),
    [myOffer, offers],
  );

  const [currencies, setCurrencies] = useState<string[]>([]);
  // فشل قائمة العملات كان بيتبلع بـ catch فاضي، فالفلتر بيرجع لاختيار افتراضي
  // من غير ما حد يعرف إن حاجة فشلت. بنسجّله وندخّله في نفس حالة الخطأ.
  const [currenciesFailed, setCurrenciesFailed] = useState(false);
  const [currency, setCurrency] = useState<string | null>(null);
  const [rankKey, setRankKey] = useState<string | null>(null);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minSkins, setMinSkins] = useState("");
  const [maxSkins, setMaxSkins] = useState("");
  const [openSheet, setOpenSheet] = useState<"price" | "skins" | "currency" | "rank" | null>(null);

  const filtersRef = useRef({ currency, rankKey, minPrice, maxPrice, minSkins, maxSkins });
  filtersRef.current = { currency, rankKey, minPrice, maxPrice, minSkins, maxSkins };

  const loadPage = useCallback(async (nextPage: number, replace: boolean) => {
    const f = filtersRef.current;
    try {
      const { offers: rows, hasMore: more } = await fetchOffersPage(nextPage, PAGE_SIZE, {
        currency: f.currency,
        rankKey: f.rankKey,
        minPrice: parseNum(f.minPrice),
        maxPrice: parseNum(f.maxPrice),
        minSkins: parseNum(f.minSkins),
        maxSkins: parseNum(f.maxSkins),
      });
      setOffers((prev) => (replace ? rows : [...prev, ...rows]));
      setPage(nextPage);
      setHasMore(more);
      if (replace) setFailed(false);
    } catch {
      // فشل الصفحة الأولى = الشاشة فاضية وبتعرض LoadErrorState (رسالة + إعادة
      // محاولة)، فالتوست هنا كان بيطلع رسالة تانية لنفس المشكلة فوق شاشة الخطأ.
      if (replace) {
        setFailed(true);
      } else {
        // فشل صفحة إضافية أثناء السكرول مفيش له شاشة، فالتوست هو الإشارة الوحيدة.
        Toast.show({ type: "error", text1: "فشل تحميل العروض", text2: "حاول مرة أخرى" });
      }
    }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    await loadPage(0, true);
    setLoading(false);
  }, [loadPage]);

  // رجوع النت = إعادة تحميل سوق الحسابات.
  useEffect(() => subscribeReconnect(() => reload()), [reload]);

  useFocusEffect(
    useCallback(() => {
      reload();
      fetchAvailableCurrencies()
        .then((rows) => {
          setCurrencies(rows);
          setCurrenciesFailed(false);
        })
        .catch(() => setCurrenciesFailed(true));
      if (userId) {
        fetchMyOffer(userId)
          .then((mine) => {
            setMyOffer(mine);
            setMyOfferId(mine?.id ?? null);
          })
          .catch(() => {});
      } else {
        setMyOffer(null);
        setMyOfferId(null);
      }
    }, [reload, userId]),
  );

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency, rankKey, minPrice, maxPrice, minSkins, maxSkins]);

  const onEndReached = async () => {
    if (loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    await loadPage(page + 1, false);
    setLoadingMore(false);
  };

  const clearFilters = () => {
    setCurrency(null);
    setRankKey(null);
    setMinPrice("");
    setMaxPrice("");
    setMinSkins("");
    setMaxSkins("");
  };

  const hasActiveFilters =
    currency !== null ||
    rankKey !== null ||
    parseNum(minPrice) !== null ||
    parseNum(maxPrice) !== null ||
    parseNum(minSkins) !== null ||
    parseNum(maxSkins) !== null;

  const onFabPress = () => {
    if (!userId) {
      setLoginModal(true);
      return;
    }
    navigation.navigate("AccountOfferForm");
  };

  const rangeButton = (label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={onPress}
    >
      <Text
        style={[styles.filterButtonText, active && styles.filterButtonTextActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Ionicons name="chevron-down" size={14} color={theme.primary} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.filterRow}>
        <View style={styles.filterSlot}>
          {rangeButton(
            currency ? currencyByCode(currency).nameAr : "العملة",
            currency !== null,
            () => setOpenSheet("currency"),
          )}
        </View>
        <View style={styles.filterSlot}>
          {rangeButton(
            rangeLabel("السعر", minPrice, maxPrice),
            parseNum(minPrice) !== null || parseNum(maxPrice) !== null,
            () => setOpenSheet("price"),
          )}
        </View>
        <View style={styles.filterSlot}>
          {rangeButton(
            rangeLabel("السكينز", minSkins, maxSkins),
            parseNum(minSkins) !== null || parseNum(maxSkins) !== null,
            () => setOpenSheet("skins"),
          )}
        </View>
        <View style={styles.filterSlot}>
          {rangeButton(rankKey ? rankNameAr(rankKey) : "الرانك", rankKey !== null, () =>
            setOpenSheet("rank"),
          )}
        </View>
        <TouchableOpacity
          style={[styles.clearButton, !hasActiveFilters && styles.clearButtonIdle]}
          onPress={clearFilters}
          accessibilityLabel="إلغاء الفلترة"
        >
          <Ionicons
            name="close"
            size={20}
            color={hasActiveFilters ? theme.error : theme.textMuted}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <>
          {/* نفس ترتيب الحالة الحقيقية: السطر التوضيحي فوق القايمة، فأول كارت
              بيفضل في مكانه لما الداتا توصل. */}
          <PartnerDisclaimer />
          <LoadingSkeleton label="جاري تحميل الحسابات...">
            <AccountsSkeleton />
          </LoadingSkeleton>
        </>
      ) : (
        <>
          <PartnerDisclaimer />
          <FlatList
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            data={gridOffers}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.columnWrapper}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) =>
              item.id === myOfferId && !item.is_active ? (
                <PendingOfferCard offer={item} />
              ) : (
                <OfferCard offer={item} isMine={item.id === myOfferId} />
              )
            }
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
              failed || currenciesFailed ? (
                <LoadErrorState
                  message="تعذر تحميل العروض. جرّب تاني."
                  offline={isConnected === false}
                  onRetry={() => {
                    void reload();
                    fetchAvailableCurrencies()
                      .then((rows) => {
                        setCurrencies(rows);
                        setCurrenciesFailed(false);
                      })
                      .catch(() => setCurrenciesFailed(true));
                  }}
                />
              ) : (
                <Text style={styles.emptyText}>
                  لا توجد عروض مطابقة حاليًا. كن أول من يعرض حسابه للبيع.
                </Text>
              )
            }
            ListFooterComponent={
              loadingMore ? (
                <ActivityIndicator color={theme.primary} style={{ marginVertical: 16 }} />
              ) : null
            }
          />
        </>
      )}

      <TouchableOpacity
        style={[styles.fab, { bottom: fabOffset }]}
        onPress={onFabPress}
        activeOpacity={0.9}
      >
        <Ionicons name={myOfferId ? "create-outline" : "add"} size={22} color={theme.onPrimaryFill} />
        <Text style={styles.fabText}>{myOfferId ? "تعديل عرضي" : "إضافة حسابي"}</Text>
      </TouchableOpacity>

      <RangeSheet
        visible={openSheet === "price"}
        title="تصفية حسب السعر"
        minLabel="من"
        maxLabel="إلى"
        initialMin={minPrice}
        initialMax={maxPrice}
        onClose={() => setOpenSheet(null)}
        onApply={(min, max) => {
          setMinPrice(min);
          setMaxPrice(max);
        }}
      />
      <RangeSheet
        visible={openSheet === "skins"}
        title="تصفية حسب عدد السكينز"
        minLabel="من سكين"
        maxLabel="إلى سكين"
        initialMin={minSkins}
        initialMax={maxSkins}
        onClose={() => setOpenSheet(null)}
        onApply={(min, max) => {
          setMinSkins(min);
          setMaxSkins(max);
        }}
      />

      <ListSheet
        visible={openSheet === "currency"}
        title="تصفية حسب العملة"
        items={[
          { label: "كل العملات", value: null },
          ...currencies.map((code) => ({ label: currencyByCode(code).nameAr, value: code })),
        ]}
        selectedValue={currency}
        onClose={() => setOpenSheet(null)}
        onSelect={setCurrency}
      />
      <ListSheet
        visible={openSheet === "rank"}
        title="تصفية حسب الرانك"
        items={[
          { label: "كل الرانكات", value: null },
          ...TOP_RANKS.map((r) => ({ label: r.name_ar, value: r.rank_key })),
        ]}
        selectedValue={rankKey}
        onClose={() => setOpenSheet(null)}
        onSelect={setRankKey}
      />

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
    filterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    clearButton: {
      width: 40,
      height: 40,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: theme.error,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    clearButtonIdle: { borderColor: theme.border },
    filterSlot: { flex: 1 },
    filterButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.background,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 6,
      height: 40,
    },
    filterButtonActive: { borderColor: theme.primary, backgroundColor: theme.primarySoft },
    filterButtonText: {
      ...TYPOGRAPHY.caption,
      fontSize: 12.5,
      color: theme.textPrimary,
      flexShrink: 1,
    },
    filterButtonTextActive: { color: theme.primary, fontFamily: APP_FONT.bold },
    sheetOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    sheetBox: {
      backgroundColor: theme.surface,
      borderTopStartRadius: 20,
      borderTopEndRadius: 20,
      padding: 20,
      paddingBottom: 28,
      gap: 16,
    },
    sheetHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sheetTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary },
    sheetClose: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    rangeRow: { flexDirection: "row-reverse", gap: 12 },
    rangeField: { flex: 1, gap: 6 },
    rangeLabel: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary },
    rangeInput: {
      minHeight: 50,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      backgroundColor: theme.inputBackground,
      borderRadius: 12,
      paddingHorizontal: 14,
      color: theme.textPrimary,
      textAlign: "center",
      ...TYPOGRAPHY.body,
    },
    sheetButtons: { flexDirection: "row-reverse", gap: 10 },
    sheetClearButton: {
      flex: 1,
      minHeight: 50,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetClearText: { ...TYPOGRAPHY.button, color: theme.textSecondary },
    sheetApplyButton: {
      flex: 2,
      minHeight: 50,
      borderRadius: 12,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetApplyText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
    listGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 10 },
    listItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 46,
      paddingHorizontal: 16,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.background,
    },
    listItemActive: { borderColor: theme.primary, backgroundColor: theme.primarySoft },
    listItemText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary },
    listItemTextActive: { color: theme.primary, fontFamily: APP_FONT.bold },
    listContent: { padding: 12, paddingBottom: 96 },
    columnWrapper: {
      gap: 10,
      // The web build does not mirror `row` under RTL, so a lone card used to
      // land on the left edge. State the direction.
      flexDirection: "row-reverse",
    },
    pendingOverlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
    },
    pendingChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      backgroundColor: theme.primaryFill,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    pendingChipText: {
      fontFamily: APP_FONT.bold,
      fontSize: 12,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    // السطر ده زيادة على كارت العرض العادي، فبقى سطر واحد صغير مقصوص بـellipsis
    // علشان محتوى الكارت ما يلزقش في الحد السفلي ويسيب نفس المسافة تحت.
    pendingMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      lineHeight: 14,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      flex: 1,
      maxWidth: "48.5%",
      marginBottom: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    cardImage: { width: "100%", height: 104 },
    mineBadge: {
      position: "absolute",
      top: 8,
      // The owner pill owns the right corner; the mockup puts "عرضي" on the
      // opposite one, and `start` collided with it under RTL.
      left: 8,
      backgroundColor: theme.primaryFill,
      borderRadius: 10,
      paddingHorizontal: 7,
      paddingVertical: 1,
    },
    ownerChip: {
      position: "absolute",
      top: 8,
      right: 8,
      backgroundColor: "rgba(0,0,0,0.55)",
      borderRadius: 999,
      paddingHorizontal: 6,
      paddingVertical: 2,
      maxWidth: "85%",
    },
    mineBadgeText: {
      ...TYPOGRAPHY.chip,
      fontSize: 11,
      lineHeight: 15,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
    // flex:1 + المسافة السفلية الثابتة: الكارتين في نفس الصف بيتمددوا لنفس الطول،
    // فسطر الرانك/السكينز بيتثبت تحت بمسافة واحدة في الحالتين مهما كان طول العنوان
    // أو عدد سطور سطر «قيد المراجعة». من غير كده محتوى كارت العرض قيد المراجعة
    // كان بيلزق في الحد السفلي.
    cardBody: { flex: 1, padding: 8, paddingBottom: 10, gap: 3 },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 11.5,
      lineHeight: 17,
      color: theme.textPrimary,
      textAlign: "right",
    },
    cardPrice: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: 13,
      lineHeight: 19,
      color: theme.primary,
      fontFamily: APP_FONT.bold,
    },
    priceRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    negotiableChip: {
      fontFamily: APP_FONT.bold,
      fontSize: 10,
      lineHeight: 16,
      paddingHorizontal: 7,
      borderRadius: 999,
      overflow: "hidden",
      // primaryLight (#D6B477) كنص على الكارت الفاتح كان 1.94:1 — أقل من 4.5.
      // في الفاتح بنستخدم goldBright (#7F5827 = 6.2:1)، وفي الغامق primaryLight
      // (#F6D79B = 12.4:1) — لأن goldBright في الغامق بني غامق على كارت غامق.
      color: isDarkTheme(theme) ? theme.primaryLight : theme.goldBright,
      backgroundColor: theme.goldWash,
    },
    cardMetaRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 6,
      marginTop: "auto",
    },
    cardMeta: { ...TYPOGRAPHY.caption, fontSize: 11, lineHeight: 15, color: theme.textMuted },
    viewsRow: { flexDirection: "row-reverse", alignItems: "center", gap: 3 },
    emptyText: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: 48,
      paddingHorizontal: 24,
    },
    fab: {
      position: "absolute",
      end: 16,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      minHeight: 48,
      paddingHorizontal: 16,
      borderRadius: 24,
      backgroundColor: theme.primaryFill,
      elevation: 6,
    },
    fabText: { ...TYPOGRAPHY.bodySmall, color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
  });
