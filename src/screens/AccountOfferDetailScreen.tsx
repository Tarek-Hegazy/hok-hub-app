// src/screens/AccountOfferDetailScreen.tsx
// تفاصيل عرض حساب: المعرض أول ما الشاشة تفتح + الأقسام + التواصل.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Linking,
} from "react-native";
import { useSelector } from "react-redux";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import { AppNavigationProp, RootStackParamList } from "../navigation/types";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import ImageGalleryModal from "../components/shared/ImageGalleryModal";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import { formatPrice } from "../constants/currencies";
import useHasPermission from "../hooks/useHasPermission";
import {
  AccountOffer,
  approveOffer,
  deleteMyOffer,
  fetchOfferById,
  incrementOfferViews,
  removeOfferAsReviewer,
} from "../services/accountOffers";
import { rankNameAr } from "./AccountMarketScreen";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function AccountOfferDetailScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  const route = useRoute<RouteProp<RootStackParamList, "AccountOfferDetail">>();
  const userId = useSelector((s: RootState) => s.auth.session?.user?.id ?? null);
  // وضع المراجعة: نفس الصفحة بالظبط، بس الأزرار بتبقى «قبول ونشر» و«حذف»
  // بدل أزرار صاحب العرض/التواصل. بيتبعت من شاشة عروض الحسابات في لوحة الإدارة.
  const reviewMode = route.params.reviewMode === true;
  const canReview = useHasPermission(reviewMode ? "shop.accounts.review" : null);

  const [offer, setOffer] = useState<AccountOffer | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const isConnected = useNetworkStatus();
  const countedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const row = await fetchOfferById(route.params.offerId);
        if (cancelled) return;
        setOffer(row);
        if (row && !countedRef.current && row.owner_id !== userId && !reviewMode) {
          countedRef.current = true;
          incrementOfferViews(row.id)
            .then((count) => setOffer((prev) => (prev ? { ...prev, views_count: count } : prev)))
            .catch(() => {});
        }
      } catch {
        Toast.show({ type: "error", text1: "فشل تحميل العرض" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [route.params.offerId, userId, reloadKey, reviewMode]);

  const images = useMemo(() => {
    if (!offer) return [];
    const all = [offer.cover_image_url, ...offer.gallery_images].filter((u): u is string => !!u);
    return Array.from(new Set(all));
  }, [offer]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }
  if (!offer) {
    // أوفلاين ومفيش نسخة محفوظة: «لم يعد متاحًا» كانت بتطلع غلط في الحالة دي.
    if (isConnected === false) {
      return (
        <View style={[styles.container, styles.center]}>
          <NoInternetState
            onRetry={() => {
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
          />
        </View>
      );
    }
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.emptyText}>هذا العرض لم يعد متاحًا.</Text>
      </View>
    );
  }

  const isMine = offer.owner_id === userId;
  const isPendingReview = offer.review_status !== "approved";

  const openWhatsApp = () => {
    if (!offer.whatsapp_number) return;
    const text = encodeURIComponent(
      `مرحبًا، أنا مهتم بعرض حسابك على HokHub: «${offer.title}» بسعر ${formatPrice(
        offer.price,
        offer.currency,
      )}. هل ما زال متاحًا؟`,
    );
    Linking.openURL(`https://wa.me/${offer.whatsapp_number}?text=${text}`).catch(() =>
      Toast.show({ type: "error", text1: "تعذر فتح واتساب" }),
    );
  };

  const openFacebook = () => {
    if (!offer.facebook_url) return;
    const url = offer.facebook_url.startsWith("http")
      ? offer.facebook_url
      : `https://${offer.facebook_url}`;
    Linking.openURL(url).catch(() => Toast.show({ type: "error", text1: "تعذر فتح الرابط" }));
  };

  const confirmDelete = async () => {
    setDeleteModal(false);
    setDeleting(true);
    try {
      if (reviewMode) {
        await removeOfferAsReviewer(offer);
      } else {
        await deleteMyOffer(offer);
      }
      Toast.show({ type: "success", text1: "تم حذف العرض" });
      navigation.goBack();
    } catch {
      Toast.show({ type: "error", text1: "فشل الحذف، حاول مرة أخرى" });
      setDeleting(false);
    }
  };

  const confirmApprove = async () => {
    setApproving(true);
    try {
      await approveOffer(offer.id);
      Toast.show({ type: "success", text1: "اتنشر العرض" });
      navigation.goBack();
    } catch {
      Toast.show({ type: "error", text1: "الموافقة فشلت، حاول مرة أخرى" });
      setApproving(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* المعرض: أول حاجة بتظهر */}
        {images.length > 0 ? (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.gallery}
          >
            {images.map((uri, index) => (
              <TouchableOpacity
                key={`${uri}-${index}`}
                activeOpacity={0.95}
                onPress={() => setViewerIndex(index)}
              >
                <ImageWithFallback uri={uri} style={styles.galleryImage} />
                <View style={styles.imageCounter}>
                  <Text style={styles.imageCounterText}>
                    {index + 1} / {images.length}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <ImageWithFallback uri={null} style={styles.galleryImage} />
        )}

        <View style={styles.body}>
          <View style={styles.bylineRow}>
            <OwnerIdentityRow
              ownerId={offer.owner_id}
              username={offer.owner_username}
              avatarUrl={offer.owner_avatar_url}
              accountType={offer.owner_account_type}
              size={28}
            />
          </View>
          <Text style={styles.title}>{offer.title}</Text>
          <Text style={styles.price}>
            {formatPrice(offer.price, offer.currency)}
            {offer.negotiable ? " · قابل للتفاوض" : " · سعر نهائي"}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Ionicons name="trophy-outline" size={15} color={theme.primary} />
              <Text style={styles.metaText}>{rankNameAr(offer.rank_key)}</Text>
            </View>
            <View style={styles.metaChip}>
              <Ionicons name="shirt-outline" size={15} color={theme.primary} />
              <Text style={styles.metaText}>{offer.skins_count} سكين</Text>
            </View>
            <View style={styles.metaChip}>
              <Ionicons name="eye-outline" size={15} color={theme.primary} />
              <Text style={styles.metaText}>{offer.views_count} مشاهدة</Text>
            </View>
            {reviewMode && (
              <View style={[styles.metaChip, styles.statusChip]}>
                <Ionicons
                  name={isPendingReview ? "time-outline" : "checkmark-circle-outline"}
                  size={15}
                  color={
                    isPendingReview
                      ? (theme.warning ?? theme.primary)
                      : (theme.success ?? theme.primary)
                  }
                />
                <Text style={[styles.metaText, styles.statusChipText]}>
                  {isPendingReview ? "قيد المراجعة" : "منشور"}
                </Text>
              </View>
            )}
          </View>

          {offer.sections.map((section, index) => (
            <View key={index} style={styles.sectionBox}>
              {!!section.title.trim() && <Text style={styles.sectionTitle}>{section.title}</Text>}
              <Text style={styles.sectionBody}>{section.body}</Text>
            </View>
          ))}

          {reviewMode ? (
            canReview ? (
              <View style={styles.ownerRow}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.deleteButton]}
                  accessibilityRole="button"
                  disabled={deleting || approving}
                  onPress={() => setDeleteModal(true)}
                >
                  {deleting ? (
                    <ActivityIndicator size="small" color={theme.onError} />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={18} color={theme.onError} />
                      <Text style={[styles.actionButtonText, { color: theme.onError }]}>
                        حذف العرض
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
                {isPendingReview && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.editButton]}
                    accessibilityRole="button"
                    disabled={deleting || approving}
                    onPress={() => void confirmApprove()}
                  >
                    {approving ? (
                      <ActivityIndicator size="small" color={theme.onPrimaryFill} />
                    ) : (
                      <>
                        <Ionicons name="checkmark" size={18} color={theme.onPrimaryFill} />
                        <Text style={styles.actionButtonText}>قبول ونشر</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <Text style={styles.safetyNote}>
                محتاج صلاحية مراجعة عروض الحسابات عشان تنشر أو تحذف.
              </Text>
            )
          ) : isMine ? (
            <View style={styles.ownerRow}>
              <TouchableOpacity
                style={[styles.actionButton, styles.editButton]}
                onPress={() => navigation.navigate("AccountOfferForm")}
              >
                <Ionicons name="create-outline" size={18} color={theme.onPrimaryFill} />
                <Text style={styles.actionButtonText}>تعديل العرض</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() => setDeleteModal(true)}
                disabled={deleting}
              >
                <Ionicons name="trash-outline" size={18} color={theme.onError} />
                <Text style={[styles.actionButtonText, { color: theme.onError }]}>حذف العرض</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.contactBox}>
              {!!offer.whatsapp_number && (
                <TouchableOpacity style={styles.whatsappButton} onPress={openWhatsApp}>
                  <Ionicons name="logo-whatsapp" size={20} color={theme.onWhatsapp} />
                  <Text style={styles.whatsappButtonText}>تواصل واتساب</Text>
                </TouchableOpacity>
              )}
              {!!offer.facebook_url && (
                <TouchableOpacity style={styles.facebookButton} onPress={openFacebook}>
                  <Ionicons name="logo-facebook" size={20} color={theme.primary} />
                  <Text style={styles.facebookButtonText}>حساب فيسبوك</Text>
                </TouchableOpacity>
              )}
              <Text style={styles.safetyNote}>
                نصيحة: اتفق على طريقة دفع آمنة وتأكد من بيانات الحساب قبل إتمام الشراء.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <ImageGalleryModal
        visible={viewerIndex !== null}
        onClose={() => setViewerIndex(null)}
        imageUrls={images.map((url) => ({ url }))}
        startIndex={viewerIndex ?? 0}
      />
      <ConfirmationModal
        visible={deleteModal}
        title="حذف العرض"
        message={
          reviewMode
            ? "العرض هيتمسح من عند صاحبه خالص ومش هيشوفه تاني. متأكد؟"
            : "سيتم حذف عرضك وصوره نهائيًا. هل أنت متأكد؟"
        }
        confirmText="حذف"
        cancelText="إلغاء"
        onCancel={() => setDeleteModal(false)}
        onConfirm={confirmDelete}
      />
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    center: { alignItems: "center", justifyContent: "center" },
    scrollContent: { paddingBottom: 32 },
    gallery: { width: SCREEN_WIDTH, height: SCREEN_WIDTH * 0.62 },
    galleryImage: { width: SCREEN_WIDTH, height: SCREEN_WIDTH * 0.62 },
    imageCounter: {
      position: "absolute",
      bottom: 10,
      end: 12,
      backgroundColor: theme.overlay,
      borderRadius: 10,
      paddingHorizontal: 7,
      paddingVertical: 1,
    },
    imageCounterText: { ...TYPOGRAPHY.caption, fontSize: 11, lineHeight: 15, color: theme.onImage },
    body: { padding: 14, gap: 8 },
    bylineRow: { flexDirection: "row-reverse", width: "100%" },
    title: {
      ...TYPOGRAPHY.h3,
      fontSize: 18,
      lineHeight: 26,
      color: theme.textPrimary,
      // عنوان العرض على اليمين زي باقي الشاشة.
      textAlign: "right",
      writingDirection: "rtl",
    },
    price: {
      ...TYPOGRAPHY.h4,
      fontSize: 15,
      lineHeight: 22,
      color: theme.primary,
      fontFamily: APP_FONT.bold,
    },
    metaRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
    metaChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: 14,
      paddingHorizontal: 8,
      minHeight: 30,
    },
    metaText: { ...TYPOGRAPHY.caption, fontSize: 12.5, color: theme.textSecondary },
    statusChip: { borderColor: theme.primary },
    statusChipText: { color: theme.primary, fontFamily: APP_FONT.semibold },
    sectionBox: {
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 12,
      gap: 5,
    },
    sectionTitle: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
      // «وصف الحساب» (عنوان بلوك من الداتا) على اليمين.
      textAlign: "right",
      writingDirection: "rtl",
    },
    sectionBody: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      // نص الوصف على اليمين.
      textAlign: "right",
      writingDirection: "rtl",
    },
    contactBox: { gap: 8, marginTop: 4 },
    whatsappButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: 48,
      borderRadius: 13,
      backgroundColor: theme.whatsapp,
    },
    whatsappButtonText: {
      ...TYPOGRAPHY.button,
      fontSize: 14,
      lineHeight: 20,
      color: theme.onWhatsapp,
      fontFamily: APP_FONT.bold,
    },
    facebookButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: 48,
      borderRadius: 13,
      borderWidth: 1.5,
      borderColor: theme.primary,
      backgroundColor: theme.surface,
    },
    facebookButtonText: {
      ...TYPOGRAPHY.button,
      fontSize: 14,
      lineHeight: 20,
      color: theme.primary,
      fontFamily: APP_FONT.bold,
    },
    safetyNote: {
      ...TYPOGRAPHY.caption,
      fontSize: 11,
      lineHeight: 15,
      color: theme.textMuted,
      textAlign: "center",
    },
    ownerRow: { flexDirection: "row-reverse", gap: 10, marginTop: 6 },
    actionButton: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 48,
      borderRadius: 13,
    },
    editButton: { backgroundColor: theme.primaryFill },
    deleteButton: { backgroundColor: theme.error },
    actionButtonText: {
      ...TYPOGRAPHY.button,
      fontSize: 14,
      lineHeight: 20,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
    emptyText: { ...TYPOGRAPHY.bodySmall, color: theme.textMuted },
  });
