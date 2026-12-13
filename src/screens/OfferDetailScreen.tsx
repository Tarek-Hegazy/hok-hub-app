// src/screens/OfferDetailScreen.tsx

import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Button,
  Linking,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import { RouteProp, useRoute } from "@react-navigation/native";
import { RootStackParamList } from "../navigation/types";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import ImageGalleryModal from "../components/shared/ImageGalleryModal";
import AppLoader from "../components/shared/AppLoader";
import { ThemeColors } from "../theme/theme";
import {
  getAccountTypeNameColors,
  getCommunityAccountType,
} from "../constants/communityRoles";

type OfferDetailRouteProp = RouteProp<RootStackParamList, "OfferDetail">;

export default function OfferDetailScreen() {
  const { theme } = useTheme();
  const route = useRoute<OfferDetailRouteProp>();
  const { offerId } = route.params;

  const styles = createStyles(theme);

  const { status } = useSelector((state: RootState) => state.chargeOffers);
  if (status === "loading" || status === "idle") {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <AppLoader visible={true} mode="inline" text="جاري تحميل التفاصيل..." />
      </View>
    );
  }

  const offer = useSelector((state: RootState) =>
    state.chargeOffers.offers.find((o) => o.id === offerId),
  );
  const allPaymentOptions = useSelector(
    (state: RootState) => state.paymentOptions.options,
  );

  // --- 🔹 1. (هنا التعديل الأهم) 🔹 ---
  // (بقى عندنا state واحد بس للصورة اللي هندوس عليها)
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);

  // (المودل دايما هياخد لستة فيها صورة واحدة بس، اللي هي دي)
  const modalImages = useMemo(() => {
    if (!selectedImageUrl) return [];
    return [{ url: selectedImageUrl }];
  }, [selectedImageUrl]);
  // --- ----------------------- ---

  // (باقي الدوال زي ما هي)
  const availablePayments = allPaymentOptions.filter((opt) =>
    offer?.payment_method_ids.includes(opt.id),
  );
  // --- 🔹 (دوال التواصل كاملة) 🔹 ---
  const openWhatsApp = () => {
    if (offer?.whatsapp_number) {
      const phone = offer.whatsapp_number.replace(/[^0-9]/g, "");
      const text = encodeURIComponent(
        `مرحبًا، أنا مهتم بعرض الشحن «${offer.offer_title}» من ${offer.owner_username || offer.company_name} على HokHub.`
      );
      Linking.openURL(`https://wa.me/${phone}?text=${text}`);
    }
  };

  const openFacebook = () => {
    if (offer?.facebook_url) {
      const url = offer.facebook_url.startsWith("http")
        ? offer.facebook_url
        : `https://${offer.facebook_url}`;
      Linking.openURL(url);
    }
  };


  if (!offer) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          العرض غير موجود
        </Text>
        <Text style={[styles.description, { color: theme.textSecondary }]}>
          ربما تم حذف هذا العرض.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      {/* 1. كارت الشركة */}
      <View
        style={[
          styles.companyCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderWidth: 1,
          },
        ]}
      >
        {/* 🔹 (الضغطة هنا بتحدد الصورة دي) 🔹 */}
        <TouchableOpacity
          onPress={() => setSelectedImageUrl(offer.owner_avatar_url || offer.company_logo_url || null)}
        >
          <ImageWithFallback
            uri={offer.owner_avatar_url || offer.company_logo_url}
            style={styles.companyLogo}
          />
        </TouchableOpacity>
        <View>
          <Text
            style={[
              styles.companyName,
              {
                color: (() => {
                  const role = getCommunityAccountType(offer.owner_account_type);
                  return role
                    ? getAccountTypeNameColors(role, theme.textPrimary === "#FFFFFF")[0]
                    : theme.primary;
                })(),
                textShadowColor: "rgba(0,0,0,0.6)",
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 2,
              },
            ]}
          >
            {offer.owner_username || offer.company_name}
          </Text>
        </View>
      </View>

      {/* 2. عنوان العرض */}
      <Text style={[styles.title, { color: theme.accent }]}>
        {offer.offer_title}
      </Text>

      {/* 3. الوصف */}
      <Text style={[styles.description, { color: theme.textPrimary }]}>
        {offer.description || "لا يوجد وصف متاح."}
      </Text>

      {/* 4. الصور الإضافية */}
      {offer.offer_images.length > 0 && (
        <>
          {/* <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            صور إضافية
          </Text> */}
          <View style={styles.imagesContainer}>
            {offer.offer_images.map((imgUri, index) => (
              // 🔹 (الضغطة هنا بتحدد الصورة دي) 🔹
              <TouchableOpacity
                key={index}
                onPress={() => setSelectedImageUrl(imgUri)}
              >
                <ImageWithFallback uri={imgUri} style={styles.extraImage} />
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {/* ... (باقي الكود زي ما هو) ... */}
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
        طرق الدفع المتاحة
      </Text>
      <View style={styles.paymentsContainer}>
        {availablePayments.map((opt) => (
          <ImageWithFallback
            key={opt.id}
            uri={opt.icon_url}
            style={styles.paymentIcon}
            contentFit="contain"
          />
        ))}
        {availablePayments.length === 0 && (
          <Text style={[styles.noPaymentText, { color: theme.textSecondary }]}>
            لا توجد طرق دفع محددة
          </Text>
        )}
      </View>
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
        تواصل مع البائع
      </Text>
      {/* --- 🔹 (هنا التعديل) 🔹 --- */}
      <View style={styles.buttonsContainer}>
        {offer.whatsapp_number && (
          <TouchableOpacity
            style={[styles.contactButton, styles.whatsappButton]}
            onPress={openWhatsApp}
          >
            <Text style={styles.whatsappButtonText}>تواصل عبر واتساب</Text>
          </TouchableOpacity>
        )}
        {offer.facebook_url && (
          <TouchableOpacity
            style={[styles.contactButton, styles.appButton]}
            onPress={openFacebook}
          >
            <Text style={styles.appButtonText}>حساب فيسبوك</Text>
          </TouchableOpacity>
        )}
      </View>
      {/* --- 🔹 (نهاية التعديل) 🔹 --- */}

      {/* --- 🔹 3. (هنا بنعرض المودل مرة واحدة) 🔹 --- */}
      <ImageGalleryModal
        visible={!!selectedImageUrl} // (هيشتغل لو selectedImageUrl مش فاضي)
        onClose={() => setSelectedImageUrl(null)} // (بيقفل المودل)
        imageUrls={modalImages} // (دايمًا بيبعت لستة فيها صورة واحدة بس)
        startIndex={0}
      />
    </ScrollView>
  );
}

// (الستايلز زي ما هي بالظبط)
const { width } = Dimensions.get("window");
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    container: { flex: 1, padding: 16 },
    companyCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 8,
      marginBottom: 16,
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
    },
    companyLogo: {
      overflow: "hidden",
      width: 50,
      height: 50,
      borderRadius: "50%", // (نص العرض عشان تبقى دايرة)
      marginRight: 12,
      borderWidth: 2, // (إطار أسمك شوية)
      borderColor: theme.primary, // (لون الإطار)
    },
    companyName: {
      ...TYPOGRAPHY.h3,
    },
    title: {
      ...TYPOGRAPHY.h2,
      marginBottom: 16,
      color: theme.textPrimary,
      // textAlign: "right",
    },
    description: {
      ...TYPOGRAPHY.body,
      fontSize: 19,
      lineHeight: 30,
      fontFamily: APP_FONT.bold,
      // textAlign: "right",
      marginBottom: 20,
    },
    sectionTitle: {
      ...TYPOGRAPHY.h4,
      marginBottom: 12,
      // textAlign: "right",
    },
    imagesContainer: {
      flexDirection: "row-reverse",
      justifyContent: "space-around",
      marginBottom: 20,
    },
    extraImage: {
      width: width / 3 - 24,
      height: 150,
      borderRadius: 8,
    },
    paymentsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      marginBottom: 20,
    },
    paymentIcon: {
      width: 60, // (مربع 50)
      height: 40, // (مربع 50)
      margin: 5,
      borderRadius: 8, // (حدود دائرية خفيفة)
      borderWidth: 1, // (إطار خفيف)
      borderColor: theme.border, // (بلون الثيم)
      overflow: "hidden", // (عشان يقص الصورة اللي بره)
      padding: 0, // (بادينج داخلي بسيط)
      backgroundColor: "white", // (خلفية بسيطة)
    },
    noPaymentText: {
      ...TYPOGRAPHY.body,
    },
    buttonsContainer: {
      flexDirection: "row", // 🔹 (خليتها row-reverse عشان الترتيب)
      justifyContent: "space-around",
      marginTop: 10,
      marginBottom: 40,
      gap: 15, // 🔹 (مسافة بسيطة بينهم)
      paddingBottom: 30,
    },

    // --- 🔹 (1. ضيف الـ 4 ستايلات دول) 🔹 ---
    contactButton: {
      flex: 1,
      paddingVertical: 8,
      minHeight: 44,
      justifyContent: "center",
      borderRadius: 8,
      alignItems: "center",
      elevation: 3, // (ظل خفيف)
    },
    whatsappButton: {
      backgroundColor: theme.whatsapp, // (لون الواتساب من الثيم)
    },
    appButton: {
      backgroundColor: theme.primary, // (اللون الأساسي من الثيم)
    },
    whatsappButtonText: {
      ...TYPOGRAPHY.bodySmall, // 🔹 (الفونت بتاعك)
      color: theme.onWhatsapp,
      fontFamily: APP_FONT.bold, // 🔹 (الفونت البولـد)
    },
    appButtonText: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.onPrimary,
      fontFamily: APP_FONT.bold, // 🔹 (الفونت البولد)
    },
  });
