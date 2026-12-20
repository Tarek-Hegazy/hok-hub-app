// src/screens/OffersListScreen.tsx

import React, { useState, useEffect } from "react"; // 🔹 1. إضافة useState
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from "react-native";
import { userErrorMessage } from "../lib/userMessages";
// 🔹 2. إضافة (useDispatch, AppDispatch, Thunk المسح)
import { useSelector, useDispatch } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import { LoadingSkeleton, OffersSkeleton } from "../components/shared/ScreenSkeletons";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import {
  ChargeOffer,
  fetchAllChargeOffers,
  deleteChargeOffer,
  realtimeOfferAdded,
  realtimeOfferUpdated,
  realtimeOfferDeleted,
} from "../store/slices/chargeOffersSlice";
import { useNavigation } from "@react-navigation/native";
import { subscribeReconnect } from "../lib/reconnectBus";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import useBottomActionOffset from "../hooks/useBottomActionOffset";
import { AppNavigationProp } from "../navigation/types";
import Toast from "react-native-toast-message"; // 🔹 3. إضافة التوست
import ConfirmationModal from "../components/shared/ConfirmationModal"; // 🔹 4. استيراد المودل بتاعك
import CustomHeader from "../components/shared/CustomHeader";
import PartnerDisclaimer from "../components/shared/PartnerDisclaimer";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../lib/supabaseClient"; // 🔹 3. استيراد Supabase
import { RealtimePostgresChangesPayload } from "@supabase/supabase-js"; // 🔹 4. استيراد النوع
import { ThemeColors } from "../theme/theme";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import NoInternetState from "../components/shared/NoInternetState";

// --- مكون الكارت (هنا كل التعديلات) ---
const OfferCard = ({ offer, isMyOffer }: { offer: ChargeOffer; isMyOffer: boolean }) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>(); // 🔹 5. تعريف الـ dispatch
  const isConnected = useNetworkStatus();

  // 🔹 6. state عشان نتحكم في ظهور المودل
  const [isDeleteModalVisible, setDeleteModalVisible] = useState(false);

  const goToDetails = () => {
    navigation.navigate("OfferDetail", { offerId: offer.id });
  };

  const goToEdit = () => {
    navigation.navigate("ShopManagement");
  };

  // 🔹 7. دالة المسح الجديدة (اللي المودل هيناديها)
  const handleConfirmDelete = async () => {
    setDeleteModalVisible(false); // 1. اقفل المودل
    // الحذف محتاج نت: بنوقف قبل أي محاولة إرسال.
    if (isConnected === false) {
      Toast.show({
        type: "error",
        text1: "محتاج اتصال بالإنترنت",
        text2: "الحذف مش هينفع من غير نت.",
      });
      return;
    }
    try {
      // 2. نادي الـ Thunk
      await dispatch(deleteChargeOffer()).unwrap();
      Toast.show({
        type: "success",
        text1: "تم الحذف بنجاح",
      });
    } catch (error) {
      // 3. اظهر أيرور لو فشل
      Toast.show({
        type: "error",
        text1: "فشل الحذف",
        text2: userErrorMessage(error),
      });
    }
  };

  return (
    <View style={styles.card}>
      <TouchableOpacity activeOpacity={0.92} onPress={goToDetails}>
        <View style={styles.banner}>
          {offer.card_image_url ? (
            <ImageWithFallback
              uri={offer.card_image_url}
              style={StyleSheet.absoluteFillObject}
              contentFit="contain"
            />
          ) : (
            <LinearGradient
              colors={[theme.primary + "4D", theme.card, theme.background]}
              start={{ x: 1, y: 0 }}
              end={{ x: 0.2, y: 1 }}
              style={StyleSheet.absoluteFillObject}
            />
          )}
          <LinearGradient
            colors={["rgba(0,0,0,0.45)", "rgba(0,0,0,0.08)"]}
            style={styles.bannerTopScrim}
          />
          <View style={styles.ownerChip}>
            <OwnerIdentityRow
              ownerId={offer.owner_id}
              username={offer.owner_username || offer.company_name}
              avatarUrl={offer.owner_avatar_url || offer.company_logo_url}
              accountType={offer.owner_account_type}
              size={28}
              onImage
            />
          </View>
          {offer.badge_visible && offer.badge_text ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{offer.badge_text}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <Text style={styles.offerTitle} numberOfLines={2}>
            {offer.offer_title}
          </Text>
          {/* أسعار الشحن بقت جوه صفحة التفاصيل بس، مش على الكارت. */}
        </View>
      </TouchableOpacity>

      {isMyOffer && (
        <View style={styles.actions}>
          <TouchableOpacity style={[styles.act, styles.actEdit]} onPress={goToEdit}>
            <Text style={styles.actEditText}>تعديل عرضي</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.act} onPress={() => setDeleteModalVisible(true)}>
            <Text style={styles.actDeleteText}>حذف العرض</Text>
          </TouchableOpacity>
        </View>
      )}

      <ConfirmationModal
        visible={isDeleteModalVisible}
        title="تأكيد الحذف"
        message="هل أنت متأكد؟ سيتم مسح العرض وكل صوره نهائيًا ولا يمكن التراجع عن هذا الإجراء."
        confirmText="حذف نهائي"
        cancelText="إلغاء"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalVisible(false)}
      />
    </View>
  );
};
// --- نهاية مكون الكارت ---

export default function OffersListScreen() {
  const fabOffset = useBottomActionOffset(24);
  const { theme } = useTheme();
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>(); // 🔹 5. تعريف الـ dispatch هنا
  const isConnected = useNetworkStatus();
  const styles = createStyles(theme);
  // 1. جلب الداتا من Redux
  const { offers, status } = useSelector((state: RootState) => state.chargeOffers);
  const { profile } = useSelector((state: RootState) => state.profile);

  // --- 🔹 6. إضافة الـ useEffect بتاع الريال تايم 🔹 ---
  useEffect(() => {
    // (دالة الاستماع)
    const handleRealtime = (payload: RealtimePostgresChangesPayload<ChargeOffer>) => {
      if (payload.eventType === "INSERT") {
        dispatch(realtimeOfferAdded(payload.new));
      } else if (payload.eventType === "UPDATE") {
        dispatch(realtimeOfferUpdated(payload.new));
      } else if (payload.eventType === "DELETE") {
        const oldId = payload.old?.id; // (نجيب الـ id بأمان)
        if (oldId) {
          // (نتأكد إنه موجود ومش undefined)
          dispatch(realtimeOfferDeleted({ id: oldId }));
        }
      }
    };

    // (الاشتراك)
    const channel = supabase
      .channel("public:charge_offers") // (اسم القناة)
      .on(
        "postgres_changes", // (استمع لتغييرات الداتا بيز)
        {
          event: "*", // (أي حدث: insert, update, delete)
          schema: "public",
          table: "charge_offers", // (على الجدول ده)
        },
        (payload) =>
          handleRealtime(payload as unknown as RealtimePostgresChangesPayload<ChargeOffer>), // (ابعته للدالة اللي فوق)
      )
      .subscribe();

    // (تنظيف الاشتراك لما الشاشة تقفل)
    return () => {
      supabase.removeChannel(channel);
    };
  }, [dispatch]); // (عشان الـ useEffect ميرنش كل شوية)

  // رجوع النت = إعادة تحميل العروض لوحدها.
  useEffect(
    () =>
      subscribeReconnect(() => {
        void dispatch(fetchAllChargeOffers());
      }),
    [dispatch],
  );
  // --- ----------------------- ---

  // (جلب العروض أول مرة: الـ thunk كان موجود بس مكانش بيتنادى، فالشاشة كانت بتفضل على السكيلتون)
  useEffect(() => {
    if (status === "idle") dispatch(fetchAllChargeOffers());
  }, [status, dispatch]);

  // 2. التحميل (Loading)
  if (isConnected === false && offers.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <CustomHeader
          title="عروض شركاء"
          subtitle="عروض من شركاء — الاتفاق والدفع برّه التطبيق"
          canGoBack={navigation.canGoBack()}
        />
        <NoInternetState onRetry={() => void dispatch(fetchAllChargeOffers())} />
      </View>
    );
  }
  if (status === "loading" || status === "idle") {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <CustomHeader
          title="عروض شركاء"
          subtitle="عروض من شركاء — الاتفاق والدفع برّه التطبيق"
          canGoBack={navigation.canGoBack()}
        />
        {/* السطر التوضيحي بيترسم في الحالتين: هو أول عنصر فوق القايمة الحقيقية،
            فوجوده هنا هو اللي بيخلي أول كارت يقع في نفس مكان السكلتون. */}
        <PartnerDisclaimer />
        <LoadingSkeleton label="جاري تحميل العروض...">
          <OffersSkeleton />
        </LoadingSkeleton>
      </View>
    );
  }

  // 3. تحديد هل اليوزر "صاحب شركة" ومعندوش عرض
  const isShopOwner = profile?.account_type === "SHOP_OWNER";
  const hasOffer = offers.some((o) => o.owner_id === profile?.id);
  const showAddButton = isShopOwner && !hasOffer;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <CustomHeader
        title="عروض شركاء"
        subtitle="عروض من شركاء — الاتفاق والدفع برّه التطبيق"
        canGoBack={navigation.canGoBack()}
      />
      <PartnerDisclaimer />
      <FlatList
        data={offers}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <OfferCard offer={item} isMyOffer={item.owner_id === profile?.id} />
        )}
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            لا توجد عروض شركاء متاحة حالياً.
          </Text>
        }
        // عرض واحد بس بيبان كأن الشاشة ناقصة/لسه بتحمّل. التلميح ده بيوضح إن
        // ده كل المتاح دلوقتي وإن القايمة هتكبر لو ظهرت عروض تانية.
        ListFooterComponent={
          offers.length === 1 ? (
            <Text style={[styles.singleOfferHint, { color: theme.textSecondary }]}>
              ده العرض الوحيد المتاح دلوقتي — عروض جديدة بتظهر هنا أول ما تتنشر.
            </Text>
          ) : null
        }
      />

      {/* 4. زرار "إضافة عرض" */}
      {showAddButton && (
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primaryFill, bottom: fabOffset }]}
          onPress={() => navigation.navigate("ShopManagement")}
        >
          <Text style={[styles.addButtonText, { color: theme.onPrimaryFill }]}>+</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// 5. الـ Styles (هنا كل التعديلات)
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    singleOfferHint: {
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 4,
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 20,
      textAlign: "center",
      writingDirection: "rtl",
    },
    emptyText: {
      ...TYPOGRAPHY.bodySmall,
      textAlign: "center",
      marginTop: 50,
      color: theme.textSecondary,
    },
    offerTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 14.5,
      lineHeight: 22,
      color: theme.textPrimary,
      textAlign: "right",
    },
    badgeText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10,
      lineHeight: 17,
      color: theme.onPrimaryFill,
    },
    card: {
      overflow: "hidden",
      marginHorizontal: 12,
      marginBottom: 11,
      borderRadius: 16,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.primary + "33",
    },
    // نسبة ثابتة 16:9 لكارت العرض، بدل ارتفاع ثابت بيسيب الصورة تاخد الشاشة.
    banner: { aspectRatio: 16 / 9, overflow: "hidden", backgroundColor: theme.background },
    bannerTopScrim: { position: "absolute", top: 0, left: 0, right: 0, height: 64 },
    ownerChip: {
      position: "absolute",
      top: 9,
      right: 9,
      maxWidth: "80%",
      paddingLeft: 6,
      paddingRight: 6,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: "rgba(0,0,0,0.55)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.10)",
    },
    badge: {
      position: "absolute",
      top: 9,
      left: 9,
      paddingHorizontal: 8,
      paddingVertical: 1,
      borderRadius: 7,
      backgroundColor: theme.primaryFill,
    },
    body: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
    prices: { marginTop: 7, gap: 5 },
    prow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
    },
    plabel: { fontFamily: APP_FONT.semibold, fontSize: 11.5, color: theme.textSecondary },
    pprice: { fontFamily: APP_FONT.bold, fontSize: 12, color: theme.primary },
    actions: {
      flexDirection: "row-reverse",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    act: { flex: 1, height: 42, alignItems: "center", justifyContent: "center" },
    actEdit: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: theme.border },
    actEditText: { fontSize: 12.5, fontFamily: APP_FONT.bold, color: theme.primary },
    actDeleteText: { fontSize: 12.5, fontFamily: APP_FONT.bold, color: theme.error },
    addButton: {
      position: "absolute",
      bottom: 60,
      right: 30,
      width: 56,
      height: 56,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.primaryFill,
      elevation: 8,
    },
    addButtonText: {
      fontFamily: APP_FONT.bold,
      fontSize: 27,
      lineHeight: 27,
      color: theme.onPrimaryFill,
    },
  });
