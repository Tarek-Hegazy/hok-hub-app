// src/screens/ShopManagementScreen.tsx

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Switch,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import { useSelector, useDispatch } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import Toast from "react-native-toast-message";

// استيراد الـ Types والـ Actions
import {
  ChargeOffer,
  UpsertChargeOffer,
  createChargeOffer,
  updateChargeOffer,
} from "../store/slices/chargeOffersSlice";
import { uploadImageAnywhere as uploadImage, deleteImage } from "../lib/storage"; // (زي ما هو)

// استيراد المكونات
import CustomTextInput from "../components/shared/CustomTextInput";
import CustomButton from "../components/shared/CustomButton";
import FormImagePicker from "../components/shared/FormImagePicker";
import { TYPOGRAPHY } from "../theme/typography";
import PaymentMethodModal from "../components/shared/PaymentMethodModal";
import MultiImagePicker from "../components/shared/MultiImagePicker";
import { ThemeColors } from "../theme/theme"; // (المسار بتاعك)
import AppLoader from "../components/shared/AppLoader"; // 🔹 1. استيراد اللودر

export default function ShopManagementScreen() {
  const { theme } = useTheme();
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<AppNavigationProp>();

  // جلب الداتا من Redux (زي ما هو)
  const { profile } = useSelector((state: RootState) => state.profile);
  const { offers, status: offersStatus } = useSelector(
    (state: RootState) => state.chargeOffers,
  );
  const { options: paymentOptions, status: paymentStatus } = useSelector(
    (state: RootState) => state.paymentOptions,
  );

  // حالة العرض (زي ما هي)
  const [myOffer, setMyOffer] = useState<ChargeOffer | null>(null);
  const [isNewOffer, setIsNewOffer] = useState(true);

  // حالة الفورم (زي ما هي)
  const [companyName, setCompanyName] = useState("");
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [cardImage, setCardImage] = useState<string | null>(null);
  const [offerTitle, setOfferTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pricingRows, setPricingRows] = useState<{ label: string; price: string }[]>([
    { label: "", price: "" },
  ]);
  const [whatsapp, setWhatsapp] = useState("");
  const [facebook, setFacebook] = useState("");
  const [offerImages, setOfferImages] = useState<string[]>([]);
  const [badgeText, setBadgeText] = useState("");
  const [badgeVisible, setBadgeVisible] = useState(false);
  const [selectedPayments, setSelectedPayments] = useState<string[]>([]);
  const [isPaymentModalVisible, setPaymentModalVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // --- 🔹 1. (هنا الإضافة) 🔹 ---
  // (State جديد عشان نخزن فيه الأخطاء)
  const [errors, setErrors] = useState<Record<string, string>>({});
  // --- -------------------- ---
  const [isPickerOpening, setIsPickerOpening] = useState(false);

  // useEffect (زي ما هو بالظبط)
  useEffect(() => {
    if (profile) {
      const foundOffer = offers.find((o) => o.owner_id === profile.id) || null;
      setMyOffer(foundOffer);
      setIsNewOffer(!foundOffer);
      // اسم الشركة واللوجو بقوا خانتين في الفورم. الافتراضي اسم المستخدم
      // وصورته (نفس السلوك القديم) لو مفيش قيمة محفوظة.
      setCompanyName(foundOffer?.company_name || profile.username || "");
      setCompanyLogo(foundOffer?.company_logo_url || profile.avatar_url || null);
      if (foundOffer) {
        setCardImage(foundOffer.card_image_url || null);
        setOfferTitle(foundOffer.offer_title);
        setDescription(foundOffer.description || "");
        setPricingRows(
          foundOffer.pricing && foundOffer.pricing.length > 0
            ? foundOffer.pricing
            : [{ label: "", price: "" }]
        );
        setWhatsapp(foundOffer.whatsapp_number || "");
        setFacebook(foundOffer.facebook_url || "");
        setOfferImages(foundOffer.offer_images || []);
        setBadgeText(foundOffer.badge_text || "");
        setBadgeVisible(foundOffer.badge_visible || false);
        setSelectedPayments(foundOffer.payment_method_ids || []);
      }
    }
  }, [offers, profile]);

  // دالة مساعدة (زي ما هي)
  const isLocalUri = (uri: string) => {
    return uri.startsWith("file://") || uri.startsWith("blob:") || uri.startsWith("data:");
  };

  // --- 🔹 2. (دالة التحقق الجديدة) 🔹 ---
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // القواعد الإجبارية
    if (!cardImage) newErrors.cardImage = "صورة العرض مطلوبة";
    if (!offerTitle.trim()) newErrors.offerTitle = "عنوان العرض مطلوب";
    if (selectedPayments.length === 0)
      newErrors.selectedPayments = "يجب اختيار وسيلة دفع واحدة على الأقل";

    // القاعدة (أو)
    const validPricing = pricingRows.filter(
      (r) => r.label.trim() && r.price.trim()
    );
    if (validPricing.length === 0 && !description.trim() && offerImages.length === 0) {
      const errorMsg = "يجب إضافة وصف أو صور إضافية للعرض";
      newErrors.description = errorMsg;
      newErrors.offerImages = errorMsg;
    }

    // قاعدة الواتساب (اختياري بس بشرط)
    const whatsappDigits = whatsapp.replace(/[^0-9]/g, "");
    if (whatsapp.trim() && !/^[0-9]{8,15}$/.test(whatsappDigits)) {
      newErrors.whatsapp =
        "اكتب الرقم بكود الدولة من غير + أو مسافات (مثال مصر: 201012345678، السعودية: 9665xxxxxxxx)";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  // --- -------------------- ---

  // --- 🔹 3. (تعديل دالة الحفظ) 🔹 ---
  const handleSave = async () => {
    if (!profile) {
      Toast.show({ type: "error", text1: "خطأ", text2: "يجب تسجيل الدخول" });
      return;
    }

    // 1. (اتأكد الأول)
    const isValid = validateForm();
    if (!isValid) {
      Toast.show({
        type: "error",
        text1: "بيانات ناقصة",
        text2: "يرجى مراجعة الحقول المطلوبة (ذات الإطار الأحمر)",
      });
      return; // (وقف الحفظ)
    }

    // 2. (لو كله تمام، كمل)
    setIsSaving(true);
    const BUCKET_NAME = "offer-images";

    try {
      // (لوجيك رفع ومسح الصور زي ما هو بالظبط)
      const processImageField = async (
        newUri: string | null,
        oldUrl: string | null,
      ): Promise<string | undefined> => {
        if (!newUri) {
          if (oldUrl) await deleteImage(BUCKET_NAME, oldUrl);
          return undefined;
        }
        if (isLocalUri(newUri)) {
          const newPublicUrl = await uploadImage(
            BUCKET_NAME,
            newUri,
            profile.id,
          );
          if (oldUrl) await deleteImage(BUCKET_NAME, oldUrl);
          return newPublicUrl;
        }
        return oldUrl || undefined;
      };
      const processImagesArray = async (
        newUris: string[],
        oldUrls: string[],
      ): Promise<string[]> => {
        const finalUrls: string[] = [];
        const localUris = newUris.filter(isLocalUri);
        for (const uri of localUris) {
          const newUrl = await uploadImage(BUCKET_NAME, uri, profile.id);
          finalUrls.push(newUrl);
        }
        const existingUrls = newUris.filter((uri) => !isLocalUri(uri));
        finalUrls.push(...existingUrls);
        for (const oldUrl of oldUrls) {
          if (!finalUrls.includes(oldUrl)) {
            await deleteImage(BUCKET_NAME, oldUrl);
          }
        }
        return finalUrls;
      };
      const finalCompanyLogoUrl =
        (await processImageField(companyLogo, myOffer?.company_logo_url || null)) ||
        profile.avatar_url ||
        undefined;
      const finalCardImageUrl = await processImageField(
        cardImage,
        myOffer?.card_image_url || null,
      );
      const finalOfferImages = await processImagesArray(
        offerImages,
        myOffer?.offer_images || [],
      );

      // 4. تجهيز الداتا للحفظ
      const offerData: UpsertChargeOffer = {
        owner_id: profile.id,
        company_name: companyName.trim() || profile.username,
        company_logo_url: finalCompanyLogoUrl,
        card_image_url: finalCardImageUrl,
        offer_title: offerTitle.trim(), // (ضفت trim)
        description: description.trim(),
        pricing: pricingRows
          .filter((r) => r.label.trim() && r.price.trim())
          .slice(0, 20)
          .map((r) => ({ label: r.label.trim(), price: r.price.trim() })),
        whatsapp_number: whatsapp.replace(/[^0-9]/g, "") || undefined,
        facebook_url: facebook.trim() || undefined,
        offer_images: finalOfferImages,
        badge_text: badgeText.trim(), // (ضفت trim)
        badge_visible: badgeVisible,
        payment_method_ids: selectedPayments,
      };

      // 5. إرسال الداتا للداتا بيز (زي ما هي)
      if (isNewOffer) {
        await dispatch(createChargeOffer(offerData)).unwrap();
        Toast.show({
          type: "success",
          text1: "تم بنجاح",
          text2: "تم إنشاء العرض",
        });
      } else {
        await dispatch(updateChargeOffer(offerData)).unwrap();
        Toast.show({
          type: "success",
          text1: "تم بنجاح",
          text2: "تم تعديل العرض",
        });
      }

      navigation.goBack();
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ فادح",
        text2: error.message || "فشل حفظ العرض أو رفع الصور",
      });
    } finally {
      setIsSaving(false);
    }
  };
  // --- -------------------- ---

  // الـ Styles
  const styles = getStyles(theme, errors); // 🔹 4. (بنمرر الأخطاء للستايل)

  // التحميل (زي ما هو)
  if (offersStatus === "loading" || paymentStatus === "loading") {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  // --- 🔹 5. (تعديل الـ JSX) 🔹 ---
  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={styles.title}>
          {isNewOffer ? "إضافة عرض شحن جديد" : "تعديل عرض الشحن"}
        </Text>

        {/* (بنمرر الأخطاء للمكونات) */}


        <CustomTextInput
          label="اسم الشركة (هيظهر للزبون على العرض)"
          placeholder={profile?.username ?? ""}
          value={companyName}
          onChangeText={setCompanyName}
          maxLength={60}
        />

        <FormImagePicker
          label="لوجو الشركة (يظهر مع العرض)"
          initialUrl={companyLogo}
          onImageSelected={setCompanyLogo}
          onPickerOpen={() => setIsPickerOpening(true)}
          onPickerClose={() => setIsPickerOpening(false)}
        />

        <FormImagePicker
          label="صورة العرض (للكارت) (مطلوب)"
          initialUrl={cardImage}
          onImageSelected={(uri) => {
            setCardImage(uri);
            setErrors((p) => ({ ...p, cardImage: "" }));
          }}
          error={errors.cardImage} // 🔹
          onPickerOpen={() => setIsPickerOpening(true)}
          onPickerClose={() => setIsPickerOpening(false)}
        />


        <CustomTextInput
          label="عنوان العرض (يظهر على الكارت) (مطلوب)"
          placeholder="مثال: خصم 20% على كل الباقات"
          value={offerTitle}
          onChangeText={(t) => {
            setOfferTitle(t);
            setErrors((p) => ({ ...p, offerTitle: "" }));
          }}
          error={errors.offerTitle} // 🔹
        />

        <Text style={styles.label}>أسعار الشحن</Text>
        {pricingRows.map((row, index) => (
          <View key={index} style={styles.pricingRow}>
            <View style={styles.pricingLabelInput}>
              <CustomTextInput
                label={index === 0 ? "العرض" : ""}
                placeholder="مثال: 100 جوهرة"
                value={row.label}
                onChangeText={(t) =>
                  setPricingRows((prev) =>
                    prev.map((r, i) => (i === index ? { ...r, label: t } : r))
                  )
                }
              />
            </View>
            <View style={styles.pricingPriceInput}>
              <CustomTextInput
                label={index === 0 ? "السعر" : ""}
                placeholder="مثال: 20 جنية"
                value={row.price}
                onChangeText={(t) =>
                  setPricingRows((prev) =>
                    prev.map((r, i) => (i === index ? { ...r, price: t } : r))
                  )
                }
              />
            </View>
            {pricingRows.length > 1 && (
              <TouchableOpacity
                style={styles.pricingRemove}
                onPress={() =>
                  setPricingRows((prev) => prev.filter((_, i) => i !== index))
                }
              >
                <Text style={styles.pricingRemoveText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        {pricingRows.length < 20 && (
          <TouchableOpacity
            style={styles.pricingAdd}
            onPress={() =>
              setPricingRows((prev) => [...prev, { label: "", price: "" }])
            }
          >
            <Text style={styles.pricingAddText}>+ إضافة عرض آخر</Text>
          </TouchableOpacity>
        )}

        <CustomTextInput
          label="ملاحظات إضافية (اختياري)"
          placeholder="اكتب أي تفاصيل إضافية عن طريقة الشحن..."
          value={description}
          onChangeText={(t) => {
            setDescription(t);
            setErrors((p) => ({ ...p, description: "", offerImages: "" }));
          }}
          multiline={true}
          numberOfLines={6}
          error={errors.description} // 🔹
        />

        <CustomTextInput
          label="رقم الواتساب بكود الدولة (اختياري)"
          placeholder="مثال: 201012345678 أو 9665xxxxxxxx"
          value={whatsapp}
          onChangeText={(t) => {
            setWhatsapp(t);
            setErrors((p) => ({ ...p, whatsapp: "" }));
          }}
          keyboardType="phone-pad"
          error={errors.whatsapp} // 🔹
          maxLength={15}
        />

        <CustomTextInput
          label="رابط فيسبوك (اختياري)"
          placeholder="facebook.com/username"
          value={facebook}
          onChangeText={setFacebook}
          autoCapitalize="none"
        />

        {/* (البادج زي ما هو) */}
        <View style={styles.switchContainer}>
          <Text style={styles.label}>
            {badgeVisible ? "البادج ظاهر" : "البادج مخفي"}
          </Text>
          <Switch
            trackColor={{ false: theme.surface, true: theme.primary }}
            thumbColor={theme.textPrimary}
            ios_backgroundColor={theme.surface}
            onValueChange={setBadgeVisible}
            value={badgeVisible}
          />
        </View>
        {badgeVisible && (
          <CustomTextInput
            label="نص البادج (اختياري)"
            placeholder="مثال: الأسرع"
            value={badgeText}
            onChangeText={setBadgeText}
            // (مفيش أيرور هنا لأنه اختياري)
          />
        )}

        <Text style={styles.label}>اختر طرق الدفع (مطلوب)</Text>
        <TouchableOpacity
          style={[
            styles.modalTriggerButton,
            !!errors.selectedPayments && styles.errorBorder,
          ]} // 🔹
          onPress={() => setPaymentModalVisible(true)}
        >
          <Text style={styles.modalTriggerText}>
            {selectedPayments.length > 0
              ? `تم اختيار ${selectedPayments.length} طريقة دفع`
              : "اضغط هنا للاختيار"}
          </Text>
        </TouchableOpacity>
        {/* 🔹 (عرض رسالة خطأ الدفع لوحدها) */}
        {!!errors.selectedPayments && (
          <Text style={styles.errorText}>{errors.selectedPayments}</Text>
        )}

        <Text style={styles.label}>صور إضافية (أو الوصف) (مطلوب)</Text>
        <MultiImagePicker
          initialUrls={offerImages}
          onImagesChanged={(uris) => {
            setOfferImages(uris);
            setErrors((p) => ({ ...p, description: "", offerImages: "" }));
          }}
          error={errors.offerImages} // 🔹
          onPickerOpen={() => setIsPickerOpening(true)}
          onPickerClose={() => setIsPickerOpening(false)}
        />

        <View style={{ height: 20 }} />

        {/* (رسالة الخطأ العامة اللي فوق الزرار) */}
        {Object.keys(errors).length > 0 && (
          <Text style={styles.mainErrorText}>يرجى مراجعة الحقول المطلوبة</Text>
        )}

        <CustomButton
          title={isSaving ? "جاري الحفظ..." : "حفظ التغييرات"}
          onPress={handleSave}
          disabled={isSaving} // (مبقاش متعطل بالـ validation)
          loading={isSaving}
        />
      </ScrollView>

      {/* (المودل زي ما هو) */}
      <PaymentMethodModal
        visible={isPaymentModalVisible}
        onClose={() => setPaymentModalVisible(false)}
        options={paymentOptions}
        selectedIds={selectedPayments}
        onSelectionChange={(ids) => {
          setSelectedPayments(ids);
          setErrors((p) => ({ ...p, selectedPayments: "" }));
        }}
      />
      <AppLoader
        visible={isPickerOpening}
        mode="fullscreen"
        text="جاري فتح المعرض..."
      />
    </SafeAreaView>
  );
}

// 🔹 6. (تعديل دالة الستايلز) 🔹
const getStyles = (
  theme: ThemeColors,
  errors: Record<string, string>, // (بقت بتاخد الأخطاء)
) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    scrollContainer: {
      padding: 16,
    },
    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    title: {
      ...TYPOGRAPHY.h2,
      color: theme.textPrimary,
      marginBottom: 20,
      textAlign: "center",
    },
    switchContainer: {
      flexDirection: "row-reverse", // 🔹 (عدلتها لـ row-reverse)
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
      paddingHorizontal: 8,
    },
    label: {
      ...TYPOGRAPHY.h4,
      color: theme.textPrimary,
      textAlign: "right", // 🔹 (رجعت الـ textAlign)
      marginBottom: 8,
    },
    modalTriggerButton: {
      backgroundColor: theme.surface,
      borderColor: theme.border, // (اللون الافتراضي)
      borderWidth: 1,
      borderRadius: 8,
      padding: 15,
      marginBottom: 0, // 🔹 (شيلنا الـ marginBottom عشان رسالة الخطأ)
      alignItems: "center",
    },
    modalTriggerText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
    },
    // (ستايل البوردر الأحمر)
    errorBorder: {
      borderColor: theme.error,
      borderWidth: 1.5,
    },
    // (ستايل رسالة الخطأ اللي فوق الزرار)
    mainErrorText: {
      ...TYPOGRAPHY.body,
      color: theme.error,
      textAlign: "center",
      marginBottom: 10,
    },
    // (ستايل رسالة الخطأ اللي تحت المكونات)
    pricingRow: {
      flexDirection: "row-reverse",
      gap: 8,
      alignItems: "flex-start",
    },
    pricingLabelInput: { flex: 1.4 },
    pricingPriceInput: { flex: 1 },
    pricingRemove: {
      width: 36,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 22,
    },
    pricingRemoveText: { ...TYPOGRAPHY.body, color: theme.error },
    pricingAdd: {
      alignItems: "center",
      paddingVertical: 10,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: theme.primary,
      borderRadius: 10,
      borderStyle: "dashed",
    },
    pricingAddText: { ...TYPOGRAPHY.body, color: theme.primary },
    errorText: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      textAlign: "right",
      marginTop: 4,
      marginBottom: 8, // (عشان يزق اللي تحته)
    },
  });
