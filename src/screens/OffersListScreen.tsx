// src/screens/OffersListScreen.tsx

import React, { useState, useEffect } from "react"; // 🔹 1. إضافة useState
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
} from "react-native";
// 🔹 2. إضافة (useDispatch, AppDispatch, Thunk المسح)
import { useSelector, useDispatch } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import {
  ChargeOffer,
  deleteChargeOffer,
  realtimeOfferAdded,
  realtimeOfferUpdated,
  realtimeOfferDeleted,
} from "../store/slices/chargeOffersSlice";
import { useNavigation } from "@react-navigation/native";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import { AppNavigationProp } from "../navigation/types";
import Toast from "react-native-toast-message"; // 🔹 3. إضافة التوست
import ConfirmationModal from "../components/shared/ConfirmationModal"; // 🔹 4. استيراد المودل بتاعك
import { supabase } from "../lib/supabaseClient"; // 🔹 3. استيراد Supabase
import { RealtimePostgresChangesPayload } from "@supabase/supabase-js"; // 🔹 4. استيراد النوع
import AppLoader from "../components/shared/AppLoader"; // 🔹 (عدل المسار لو مختلف)
import { ThemeColors } from "../theme/theme";
import {
  getAccountTypeNameColors,
  getCommunityAccountType,
} from "../constants/communityRoles";

// --- مكون الكارت (هنا كل التعديلات) ---
const OfferCard = ({
  offer,
  isMyOffer,
}: {
  offer: ChargeOffer;
  isMyOffer: boolean;
}) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>(); // 🔹 5. تعريف الـ dispatch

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
    try {
      // 2. نادي الـ Thunk
      await dispatch(deleteChargeOffer()).unwrap();
      Toast.show({
        type: "success",
        text1: "تم الحذف بنجاح",
      });
    } catch (error: any) {
      // 3. اظهر أيرور لو فشل
      Toast.show({
        type: "error",
        text1: "فشل الحذف",
        text2: error.message || "حدث خطأ ما",
      });
    }
  };

  return (
    <View
      style={[
        styles.cardContainer,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderWidth: 1.5,
        },
      ]}
    >
      <TouchableOpacity onPress={goToDetails}>
        {/* 1. صورة الكارت (الخلفية) */}
        <ImageWithFallback
          uri={offer.card_image_url}
          style={styles.cardImage}
        />

        {/* 2. لوجو الشركة واسمها (فوق الصورة) */}
        <View style={styles.companyHeader}>
          <ImageWithFallback
            uri={offer.owner_avatar_url || offer.company_logo_url}
            style={styles.companyLogo}
          />
          <Text
            style={[
              styles.companyName,
              {
                color: (() => {
                  const role = getCommunityAccountType(
                    offer.owner_account_type
                  );
                  return role
                    ? getAccountTypeNameColors(
                        role,
                        theme.textPrimary === "#FFFFFF"
                      )[0]
                    : theme.primary;
                })(),
                textShadowColor: "rgba(0,0,0,0.85)",
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 3,
              },
            ]}
          >
            {offer.owner_username || offer.company_name}
          </Text>
        </View>

        {/* 3. عنوان العرض (تحت الصورة) */}
        <Text style={[styles.offerTitle, { color: theme.textPrimary }]}>
          {offer.offer_title}
        </Text>

        {/* 4. البادج (فوق على الشمال) */}
        {offer.badge_visible && (
          <View
            style={[
              styles.badgeContainer,
              {
                backgroundColor: theme.badgeBackground,
                borderColor: theme.badgeBorder,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: theme.textHighlight }]}>
              {offer.badge_text}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {/* --- 🔹 8. تعديل الـ UI بتاع الأزرار (زي ما اقترحت المرة اللي فاتت) 🔹 --- */}
      {isMyOffer && (
        <View style={styles.buttonContainer}>
          {/* زرار التعديل */}
          <TouchableOpacity
            style={[styles.editButton, { backgroundColor: theme.surface }]}
            onPress={goToEdit}
          >
            <Text style={[styles.editButtonText, { color: theme.accent }]}>
              تعديل عرضي
            </Text>
          </TouchableOpacity>

          {/* زرار المسح */}
          <TouchableOpacity
            style={[styles.deleteButton, { backgroundColor: theme.surface }]}
            onPress={() => setDeleteModalVisible(true)} // 🔹 (بيفتح المودل)
          >
            <Text style={[styles.deleteButtonText, { color: theme.error }]}>
              حذف العرض
            </Text>
          </TouchableOpacity>
        </View>
      )}
      {/* --- 🔹 نهاية تعديل الأزرار 🔹 --- */}

      {/* --- 🔹 9. إضافة المودل بتاعك هنا 🔹 --- */}
      <ConfirmationModal
        visible={isDeleteModalVisible}
        title="تأكيد الحذف"
        message="هل أنت متأكد؟ سيتم مسح العرض وكل صوره نهائيًا ولا يمكن التراجع عن هذا الإجراء."
        confirmText="حذف نهائي"
        cancelText="إلغاء"
        onConfirm={handleConfirmDelete} // 🔹 (بينادي الدالة اللي فوق)
        onCancel={() => setDeleteModalVisible(false)} // 🔹 (بيقفل المودل)
      />
    </View>
  );
};
// --- نهاية مكون الكارت ---

export default function OffersListScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>(); // 🔹 5. تعريف الـ dispatch هنا
  const styles = createStyles(theme);
  // 1. جلب الداتا من Redux
  const { offers, status } = useSelector(
    (state: RootState) => state.chargeOffers,
  );
  const { profile } = useSelector((state: RootState) => state.profile);

  // --- 🔹 6. إضافة الـ useEffect بتاع الريال تايم 🔹 ---
  useEffect(() => {
    // (دالة الاستماع)
    const handleRealtime = (
      payload: RealtimePostgresChangesPayload<ChargeOffer>,
    ) => {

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
        (payload) => handleRealtime(payload as any), // (ابعته للدالة اللي فوق)
      )
      .subscribe();


    // (تنظيف الاشتراك لما الشاشة تقفل)
    return () => {
      supabase.removeChannel(channel);
    };
  }, [dispatch]); // (عشان الـ useEffect ميرنش كل شوية)
  // --- ----------------------- ---

  // 2. التحميل (Loading)
  if (status === "loading" || status === "idle") {
    return (
      // 🔹 1. استخدمنا View عشان نخليه في النص
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        {/* 🔹 2. استبدلنا ActivityIndicator بـ AppLoader */}
        <AppLoader visible={true} mode="inline" text="جاري تحميل العروض..." />
      </View>
    );
  }

  // 3. تحديد هل اليوزر "صاحب شركة" ومعندوش عرض
  const isShopOwner = profile?.account_type === "SHOP_OWNER";
  const hasOffer = offers.some((o) => o.owner_id === profile?.id);
  const showAddButton = isShopOwner && !hasOffer;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        data={offers}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <OfferCard offer={item} isMyOffer={item.owner_id === profile?.id} />
        )}
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            لا توجد عروض شحن متاحة حالياً.
          </Text>
        }
      />

      {/* 4. زرار "إضافة عرض" */}
      {showAddButton && (
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate("ShopManagement")}
        >
          <Text style={[styles.addButtonText, { color: theme.onPrimary }]}>
            +
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// 5. الـ Styles (هنا كل التعديلات)
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    container: { flex: 1 },
    emptyText: {
      ...TYPOGRAPHY.body,
      textAlign: "center",
      marginTop: 50,
    },
    cardContainer: {
      overflow: "hidden",
      marginHorizontal: 14,
      marginTop: 10,
      marginBottom: 14,
      borderRadius: 16,
      elevation: 3,
      shadowOpacity: 0.1,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 4,
    },
    cardImage: {
      width: "100%",
      height: 180,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
    },
    companyHeader: {
      position: "absolute",
      top: 10,
      right: 10,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgba(0,0,0,0.5)",
      padding: 6,
      borderRadius: 8,
    },
    companyLogo: {
      overflow: "hidden",
      width: 30,
      height: 30,
      borderRadius: "50%", // (نص العرض عشان تبقى دايرة)
      marginRight: 8,
      borderWidth: 1, // (الإطار)
      borderColor: theme.primary, // (لون الإطار)
    },
    companyName: {
      ...TYPOGRAPHY.h4,
    },
    offerTitle: {
      ...TYPOGRAPHY.h3,
      fontSize: 18,
      padding: 8,
      // textAlign: "right",
    },
    badgeContainer: {
      position: "absolute",
      top: 10,
      left: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
    },
    badgeText: {
      ...TYPOGRAPHY.bigCaption,
      fontFamily: APP_FONT.bold,
    },

    // --- 🔹 10. الستايلز الجديدة للأزرار 🔹 ---
    buttonContainer: {
      flexDirection: "row", // عشان يبقوا جنب بعض (يمين وشمال)
      borderTopWidth: 1,
      borderColor: theme.border,
    },
    editButton: {
      flex: 1, // ياخد نص المساحة
      padding: 12,
      alignItems: "center",
      borderBottomLeftRadius: 12,
      borderRightWidth: 0.5, // خط فاصل في النص
      borderColor: theme.border,
    },
    deleteButton: {
      flex: 1, // ياخد نص المساحة
      padding: 12,
      alignItems: "center",
      borderBottomRightRadius: 12,
      borderLeftWidth: 0.5, // خط فاصل في النص
      borderColor: theme.border,
    },
    editButtonText: {
      ...TYPOGRAPHY.h4,
      textAlign: "center",
      fontFamily: APP_FONT.bold,
    },
    deleteButtonText: {
      ...TYPOGRAPHY.h4,
      textAlign: "center",
      fontFamily: APP_FONT.bold,
    },
    // --- ----------------------- ---

    addButton: {
      position: "absolute",
      bottom: 60,
      right: 30,
      width: 60,
      height: 60,
      borderRadius: 30,
      justifyContent: "center",
      alignItems: "center",
      elevation: 8,
    },
    addButtonText: {
      fontFamily: APP_FONT.bold,
      fontSize: 30,
      lineHeight: 30,
    },
  });
