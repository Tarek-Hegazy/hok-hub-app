// src/screens/OfferDetailScreen.tsx

import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Linking,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { useSelector, useDispatch } from "react-redux";
import { AppDispatch } from "../store/store";
import { RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import { RouteProp, useRoute } from "@react-navigation/native";
import { RootStackParamList } from "../navigation/types";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import ImageGalleryModal from "../components/shared/ImageGalleryModal";
import AppLoader from "../components/shared/AppLoader";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { fetchAllChargeOffers } from "../store/slices/chargeOffersSlice";
import { ThemeColors } from "../theme/theme";

type OfferDetailRouteProp = RouteProp<RootStackParamList, "OfferDetail">;

export default function OfferDetailScreen() {
  const { theme } = useTheme();
  const route = useRoute<OfferDetailRouteProp>();
  const { offerId } = route.params;

  const styles = createStyles(theme);

  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const { status } = useSelector((state: RootState) => state.chargeOffers);
  // العرض بنقراه قبل فرع التحميل عشان نعرف: فيه كاش ولا لأ.
  const offer = useSelector((state: RootState) =>
    state.chargeOffers.offers.find((o) => o.id === offerId),
  );
  const allPaymentOptions = useSelector((state: RootState) => state.paymentOptions.options);

  // --- 🔹 1. (هنا التعديل الأهم) 🔹 ---
  // (بقى عندنا state واحد بس للصورة اللي هندوس عليها)
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);

  // (المودل دايما هياخد لستة فيها صورة واحدة بس، اللي هي دي)
  const modalImages = useMemo(() => {
    if (!selectedImageUrl) return [];
    return [{ url: selectedImageUrl }];
  }, [selectedImageUrl]);

  if (status === "loading" || status === "idle") {
    // أوفلاين ومفيش نسخة محفوظة من العرض: مفيش أي حاجة هتوصل، فبدل اللودر
    // الأبدي بنعرض حالة «مفيش اتصال» المشتركة. لو فيه كاش، اللودر بيكمّل عادي.
    if (isConnected === false && !offer) {
      return (
        <View style={[styles.center, { backgroundColor: theme.background }]}>
          <NoInternetState onRetry={() => void dispatch(fetchAllChargeOffers())} />
        </View>
      );
    }
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <AppLoader visible={true} mode="inline" text="جاري تحميل التفاصيل..." />
      </View>
    );
  }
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
        `مرحبًا، أنا مهتم بعرض الشحن «${offer.offer_title}» من ${offer.owner_username || offer.company_name} على HokHub.`,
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
        <Text style={[styles.title, { color: theme.textPrimary }]}>العرض غير موجود</Text>
        <Text style={[styles.description, { color: theme.textSecondary }]}>
          ربما تم حذف هذا العرض.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* 1. كارت الشركة */}
      <View style={styles.companyCard}>
        {/* 🔹 (الضغطة هنا بتحدد الصورة دي) 🔹 */}
        <View style={styles.ownerRow}>
          <OwnerIdentityRow
            ownerId={offer.owner_id}
            username={offer.owner_username || offer.company_name}
            avatarUrl={offer.owner_avatar_url || offer.company_logo_url}
            accountType={offer.owner_account_type}
            size={28}
          />
        </View>
      </View>

      {/* 2. عنوان العرض */}
      <Text style={[styles.title, { color: theme.accent }]}>{offer.offer_title}</Text>

      {/* 3. أسعار الشحن */}
      {offer.pricing && offer.pricing.length > 0 ? (
        <View style={styles.pricingBox}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>أسعار الشحن</Text>
          {offer.pricing.map((row, index) => {
            const match = row.price.match(/^(\d[\d.,]*)\s*(.*)$/);
            const labelMatch = row.label.match(/^(\d[\d.,]*)\s*(.*)$/);
            return (
              <View key={index} style={styles.pricingRow}>
                <Text style={[styles.pricingLabel, { color: theme.textPrimary }]}>
                  {labelMatch ? (
                    <>
                      <Text style={{ color: theme.primary, fontFamily: APP_FONT.bold }}>
                        {labelMatch[1]}
                      </Text>
                      {labelMatch[2] ? ` ${labelMatch[2]}` : ""}
                    </>
                  ) : (
                    row.label
                  )}
                </Text>
                <Text style={[styles.pricingFor, { color: theme.textSecondary }]}>بسعر</Text>
                <Text style={styles.pricingPrice}>
                  <Text style={{ color: theme.primary, fontFamily: APP_FONT.bold }}>
                    {match ? match[1] : row.price}
                  </Text>
                  {match && match[2] ? (
                    <Text style={{ color: theme.textPrimary }}> {match[2]}</Text>
                  ) : null}
                </Text>
                {/* فاصل بيسحب الفراغ لآخر السطر بدل ما يتوزّع بين النصوص */}
                <View style={{ flex: 1 }} />
              </View>
            );
          })}
          {!!offer.description?.trim() && (
            <Text style={[styles.description, { color: theme.textSecondary, marginTop: 12 }]}>
              {offer.description}
            </Text>
          )}
        </View>
      ) : (
        <Text style={[styles.description, { color: theme.textPrimary }]}>
          {offer.description || "لا يوجد وصف متاح."}
        </Text>
      )}

      {/* 4. الصور الإضافية */}
      {offer.offer_images.length > 0 && (
        <>
          {/* <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            صور إضافية
          </Text> */}
          <View style={styles.imagesContainer}>
            {offer.offer_images.map((imgUri, index) => (
              // 🔹 (الضغطة هنا بتحدد الصورة دي) 🔹
              <TouchableOpacity key={index} onPress={() => setSelectedImageUrl(imgUri)}>
                <ImageWithFallback uri={imgUri} style={styles.extraImage} />
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {/* ... (باقي الكود زي ما هو) ... */}
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>طرق الدفع المتاحة</Text>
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
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>تواصل مع البائع</Text>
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
          <TouchableOpacity style={[styles.contactButton, styles.appButton]} onPress={openFacebook}>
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
    container: { flex: 1, padding: 14 },
    companyCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginBottom: 10,
    },
    companyLogo: {
      overflow: "hidden",
      width: 44,
      height: 44,
      borderRadius: "50%", // (نص العرض عشان تبقى دايرة)
      marginRight: 10,
      borderWidth: 2, // (إطار أسمك شوية)
      borderColor: theme.primary, // (لون الإطار)
    },
    companyName: {
      ...TYPOGRAPHY.h4,
    },
    ownerRow: { flexDirection: "row-reverse", width: "100%" },
    title: {
      ...TYPOGRAPHY.h3,
      fontSize: 19,
      lineHeight: 27,
      marginBottom: 12,
      color: theme.textPrimary,
      // عنوان العرض («خصم على كل العروض») على اليمين زي باقي الشاشة.
      textAlign: "right",
      writingDirection: "rtl",
    },
    description: {
      ...TYPOGRAPHY.body,
      fontSize: 16,
      lineHeight: 24,
      fontFamily: APP_FONT.bold,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 14,
    },
    pricingBox: { marginBottom: 14 },
    pricingRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      // السطر بقى متلم على اليمين: كان العنوان flex:1 فالسعر بيتزق لآخر
      // الشمال والفراغ بين نص الجوهرة والسعر يبقى بعرض الشاشة تقريبًا.
      justifyContent: "flex-start",
      gap: 6,
      paddingVertical: 7,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    pricingLabel: {
      ...TYPOGRAPHY.body,
      fontSize: 15,
      lineHeight: 22,
      fontFamily: APP_FONT.bold,
      flexShrink: 1,
      textAlign: "right",
      writingDirection: "rtl",
    },
    pricingFor: { ...TYPOGRAPHY.caption, fontSize: 13 },
    pricingPrice: { ...TYPOGRAPHY.body, fontSize: 15, lineHeight: 22 },
    sectionTitle: {
      ...TYPOGRAPHY.h4,
      fontSize: 15,
      lineHeight: 22,
      marginBottom: 10,
      // «أسعار الشحن» و«طرق الدفع المتاحة» و«تواصل مع البائع» على اليمين.
      textAlign: "right",
      writingDirection: "rtl",
    },
    imagesContainer: {
      flexDirection: "row-reverse",
      justifyContent: "space-around",
      marginBottom: 14,
    },
    extraImage: {
      width: width / 3 - 24,
      height: 150,
      borderRadius: 8,
    },
    paymentsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      marginBottom: 14,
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
      ...TYPOGRAPHY.bodySmall,
    },
    buttonsContainer: {
      flexDirection: "row-reverse", // 🔹 (خليتها row-reverse عشان الترتيب)
      justifyContent: "space-around",
      marginTop: 8,
      marginBottom: 24,
      gap: 12, // 🔹 (مسافة بسيطة بينهم)
      paddingBottom: 18,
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
      backgroundColor: theme.primaryFill, // (اللون الأساسي من الثيم)
    },
    whatsappButtonText: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: 13,
      lineHeight: 19, // 🔹 (الفونت بتاعك)
      color: theme.onWhatsapp,
      fontFamily: APP_FONT.bold, // 🔹 (الفونت البولـد)
    },
    appButtonText: {
      ...TYPOGRAPHY.bodySmall,
      fontSize: 13,
      lineHeight: 19,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold, // 🔹 (الفونت البولد)
    },
  });
