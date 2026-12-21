// src/screens/AccountOfferFormScreen.tsx
// إضافة / تعديل عرض الحساب (عرض واحد لكل مستخدم).

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
  Image,
} from "react-native";
import { useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import Toast from "react-native-toast-message";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import { AppNavigationProp } from "../navigation/types";
import { HOK_RANKS } from "../constants/ranks";
import { CURRENCIES } from "../constants/currencies";
import { useImageConfirm } from "../components/shared/ImageConfirmProvider";
import {
  AccountOffer,
  MAX_GALLERY_IMAGES,
  OfferSection,
  deleteOfferImages,
  fetchMyOffer,
  saveMyOffer,
  uploadOfferImage,
} from "../services/accountOffers";

const TOP_RANKS = HOK_RANKS.filter((r) => r.tier_order >= 6);
const isRemote = (uri: string) => uri.startsWith("http");

export default function AccountOfferFormScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  const userId = useSelector((s: RootState) => s.auth.session?.user?.id ?? null);

  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const isConnected = useNetworkStatus();
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState<AccountOffer | null>(null);

  const [title, setTitle] = useState("");
  const [priceText, setPriceText] = useState("");
  const [currency, setCurrency] = useState("EGP");
  const [negotiable, setNegotiable] = useState(false);
  const [rankKey, setRankKey] = useState<string>("mythic");
  const [skinsText, setSkinsText] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [facebook, setFacebook] = useState("");
  const [sections, setSections] = useState<OfferSection[]>([{ title: "وصف الحساب", body: "" }]);
  // images[0] is the cover. Entries are remote URLs or local URIs.
  const [images, setImages] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    fetchMyOffer(userId)
      .then((mine) => {
        if (!mine) return;
        setExisting(mine);
        setTitle(mine.title);
        setPriceText(String(mine.price));
        setCurrency(mine.currency);
        setNegotiable(mine.negotiable);
        setRankKey(mine.rank_key);
        setSkinsText(String(mine.skins_count));
        setWhatsapp(mine.whatsapp_number ?? "");
        setFacebook(mine.facebook_url ?? "");
        setSections(mine.sections.length ? mine.sections : [{ title: "وصف الحساب", body: "" }]);
        const all = [mine.cover_image_url, ...mine.gallery_images].filter((u): u is string => !!u);
        setImages(Array.from(new Set(all)).slice(0, MAX_GALLERY_IMAGES));
      })
      .catch(() => Toast.show({ type: "error", text1: "فشل تحميل عرضك الحالي" }))
      .finally(() => setLoading(false));
  }, [userId, reloadKey]);

  const confirmImage = useImageConfirm();
  const pickImages = async () => {
    const remaining = MAX_GALLERY_IMAGES - images.length;
    if (remaining <= 0) {
      Toast.show({
        type: "info",
        text1: `الحد الأقصى ${MAX_GALLERY_IMAGES} صور`,
        text2: "يمكنك إرسال صور إضافية للمشتري عبر واتساب",
      });
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Toast.show({ type: "error", text1: "نحتاج إذن الوصول للصور" });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.7,
    });
    if (result.canceled) return;
    if (!(await confirmImage(result.assets[0].uri, "صورة العرض"))) return;
    setImages((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, MAX_GALLERY_IMAGES));
  };

  const removeImage = (index: number) => setImages((prev) => prev.filter((_, i) => i !== index));

  const makeCover = (index: number) =>
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return next;
    });

  const updateSection = (index: number, patch: Partial<OfferSection>) =>
    setSections((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  const validate = (): string | null => {
    if (title.trim().length < 3) return "اكتب عنوانًا واضحًا للعرض";
    const price = parseFloat(priceText.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(price) || price <= 0) return "اكتب سعرًا صحيحًا";
    if (images.length === 0) return "أضف صورة واحدة على الأقل للحساب";
    const digits = whatsapp.replace(/[^0-9]/g, "");
    if (!digits) return "اكتب رقم واتساب للتواصل";
    if (digits.length < 10 || digits.length > 15)
      return "رقم واتساب يجب أن يبدأ بكود الدولة، مثال: 2010xxxxxxxx";
    if (!sections.some((s) => s.body.trim())) return "اكتب وصفًا للحساب في قسم واحد على الأقل";
    return null;
  };

  const onSave = async () => {
    if (!userId || saving) return;
    const problem = validate();
    if (problem) {
      Toast.show({ type: "error", text1: problem });
      return;
    }
    setSaving(true);
    try {
      // Upload new local images (compressed inside the service).
      const finalUrls: string[] = [];
      for (const uri of images) {
        finalUrls.push(isRemote(uri) ? uri : await uploadOfferImage(uri, userId));
      }
      const cleanSections = sections
        .map((s) => ({ title: s.title.trim(), body: s.body.trim() }))
        .filter((s) => s.body);
      const saved = await saveMyOffer(
        userId,
        {
          title: title.trim(),
          cover_image_url: finalUrls[0] ?? null,
          gallery_images: finalUrls.slice(1),
          sections: cleanSections,
          price: parseFloat(priceText.replace(/[^0-9.]/g, "")),
          currency,
          negotiable,
          rank_key: rankKey,
          skins_count: parseInt(skinsText.replace(/[^0-9]/g, ""), 10) || 0,
          whatsapp_number: whatsapp.replace(/[^0-9]/g, ""),
          facebook_url: facebook.trim() || null,
        },
        existing?.id ?? null,
      );
      // Delete remote images that were removed/replaced.
      if (existing) {
        const before = [existing.cover_image_url, ...existing.gallery_images].filter(
          (u): u is string => !!u,
        );
        const removed = before.filter((u) => !finalUrls.includes(u));
        if (removed.length) await deleteOfferImages(removed);
      }
      Toast.show({ type: "success", text1: existing ? "تم تحديث عرضك" : "تم نشر عرضك" });
      navigation.replace("AccountOfferDetail", { offerId: saved.id });
    } catch (e) {
      Toast.show({
        type: "error",
        text1: "فشل الحفظ",
        text2: (e as { message?: string } | null)?.message ?? "حاول مرة أخرى",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!userId) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.hint}>عرض حساب للبيع يتطلب تسجيل دخول أولًا.</Text>
        <TouchableOpacity style={styles.saveButton} onPress={() => navigation.navigate("Login")}>
          <Text style={styles.saveButtonText}>تسجيل الدخول</Text>
        </TouchableOpacity>
      </View>
    );
  }
  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }
  // أوفلاين ومفيش عرض محفوظ: الفورم كان بيطلع فاضي ويسمح بالكتابة ثم يفشل
  // في الحفظ. بنعرض الحالة المشتركة بدل كده.
  if (!existing && isConnected === false) {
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
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={styles.label}>عنوان العرض</Text>
        <TextInput
          style={styles.input}
          placeholder="مثال: حساب 55 سكين للبيع"
          placeholderTextColor={theme.placeholder}
          value={title}
          onChangeText={setTitle}
          maxLength={120}
        />

        <Text style={styles.label}>
          صور الحساب ({images.length}/{MAX_GALLERY_IMAGES}) — الأولى هي الغلاف
        </Text>
        <View style={styles.imagesGrid}>
          {images.map((uri, index) => (
            <View key={`${uri}-${index}`} style={styles.thumbBox}>
              <Image source={{ uri }} style={styles.thumb} />
              {index === 0 && (
                <View style={styles.coverBadge}>
                  <Text style={styles.coverBadgeText}>الغلاف</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.thumbRemove}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => removeImage(index)}
              >
                <Ionicons name="close" size={14} color={theme.onError} />
              </TouchableOpacity>
              {index !== 0 && (
                <TouchableOpacity style={styles.thumbCover} onPress={() => makeCover(index)}>
                  <Text style={styles.thumbCoverText}>اجعله الغلاف</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
          {images.length < MAX_GALLERY_IMAGES && (
            <TouchableOpacity style={styles.addImageBox} onPress={pickImages}>
              <Ionicons name="add" size={28} color={theme.primary} />
              <Text style={styles.addImageText}>إضافة صور</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.hint}>
          الصور تُضغط تلقائيًا قبل الرفع. لو عندك صور أكثر، ابعتها للمشتري على واتساب.
        </Text>

        <Text style={styles.label}>السعر</Text>
        <View style={styles.priceRow}>
          <TextInput
            style={[styles.input, styles.priceInput]}
            placeholder="0"
            placeholderTextColor={theme.placeholder}
            keyboardType="numeric"
            value={priceText}
            onChangeText={setPriceText}
          />
          <View style={styles.negotiableBox}>
            <Text style={styles.negotiableText}>قابل للتفاوض</Text>
            <Switch
              value={negotiable}
              onValueChange={setNegotiable}
              trackColor={{ true: theme.primary, false: theme.border }}
              thumbColor={theme.surface}
            />
          </View>
        </View>

        <Text style={styles.label}>العملة</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {CURRENCIES.map((c) => chip(c.nameAr, currency === c.code, () => setCurrency(c.code)))}
          </View>
        </ScrollView>

        <Text style={styles.label}>الرانك الحالي</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {TOP_RANKS.map((r) =>
              chip(r.name_ar, rankKey === r.rank_key, () => setRankKey(r.rank_key)),
            )}
          </View>
        </ScrollView>

        <Text style={styles.label}>عدد السكينز الكلي</Text>
        <TextInput
          style={styles.input}
          placeholder="مثال: 55"
          placeholderTextColor={theme.placeholder}
          keyboardType="numeric"
          value={skinsText}
          onChangeText={setSkinsText}
        />

        <Text style={styles.label}>أقسام الوصف</Text>
        <Text style={styles.hint}>
          سمِّ كل قسم كما تحب (السكينز، الأبطال، الشحن...) واضغط Enter لبدء سطر جديد داخل القسم.
        </Text>
        {sections.map((section, index) => (
          <View key={index} style={styles.sectionEditor}>
            <View style={styles.sectionHeaderRow}>
              <TextInput
                style={[styles.input, styles.sectionTitleInput]}
                placeholder="عنوان القسم"
                placeholderTextColor={theme.placeholder}
                value={section.title}
                onChangeText={(t) => updateSection(index, { title: t })}
                maxLength={60}
              />
              {sections.length > 1 && (
                <TouchableOpacity
                  style={styles.sectionRemove}
                  onPress={() => setSections((prev) => prev.filter((_, i) => i !== index))}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.error} />
                </TouchableOpacity>
              )}
            </View>
            <TextInput
              style={[styles.input, styles.sectionBodyInput]}
              placeholder={"اكتب التفاصيل هنا...\nكل سطر جديد يظهر كما هو"}
              placeholderTextColor={theme.placeholder}
              value={section.body}
              onChangeText={(t) => updateSection(index, { body: t })}
              multiline
              textAlignVertical="top"
            />
          </View>
        ))}
        <TouchableOpacity
          style={styles.addSectionButton}
          onPress={() => setSections((prev) => [...prev, { title: "", body: "" }])}
        >
          <Ionicons name="add" size={18} color={theme.primary} />
          <Text style={styles.addSectionText}>إضافة قسم آخر</Text>
        </TouchableOpacity>

        <Text style={styles.label}>رقم واتساب (بكود الدولة)</Text>
        <TextInput
          style={styles.input}
          placeholder="مثال: 2010xxxxxxxx"
          placeholderTextColor={theme.placeholder}
          keyboardType="phone-pad"
          value={whatsapp}
          onChangeText={setWhatsapp}
        />

        <Text style={styles.label}>رابط فيسبوك (اختياري)</Text>
        <TextInput
          style={styles.input}
          placeholder="facebook.com/username"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="none"
          value={facebook}
          onChangeText={setFacebook}
        />

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={onSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={theme.onPrimaryFill} />
          ) : (
            <Text style={styles.saveButtonText}>{existing ? "حفظ التعديلات" : "نشر العرض"}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    center: { alignItems: "center", justifyContent: "center", padding: 24, gap: 16 },
    scrollContent: { padding: 16, paddingBottom: 40, gap: 8 },
    label: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
      marginTop: 12,
    },
    hint: { ...TYPOGRAPHY.caption, color: theme.textMuted },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      backgroundColor: theme.inputBackground,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: theme.textPrimary,
      textAlign: "right",
      ...TYPOGRAPHY.body,
    },
    imagesGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 10 },
    thumbBox: { width: 96, height: 96, borderRadius: 12, overflow: "hidden" },
    thumb: { width: "100%", height: "100%" },
    coverBadge: {
      position: "absolute",
      top: 6,
      start: 6,
      backgroundColor: theme.primaryFill,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    coverBadgeText: { ...TYPOGRAPHY.caption, color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
    thumbRemove: {
      position: "absolute",
      top: 6,
      end: 6,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.error,
      alignItems: "center",
      justifyContent: "center",
    },
    thumbCover: {
      position: "absolute",
      bottom: 0,
      start: 0,
      end: 0,
      backgroundColor: theme.overlay,
      alignItems: "center",
      paddingVertical: 3,
    },
    thumbCoverText: { ...TYPOGRAPHY.caption, color: theme.onImage },
    addImageBox: {
      width: 96,
      height: 96,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: theme.primary,
      backgroundColor: theme.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
    },
    addImageText: { ...TYPOGRAPHY.caption, color: theme.primary, fontFamily: APP_FONT.bold },
    priceRow: { flexDirection: "row-reverse", gap: 10, alignItems: "center" },
    priceInput: { flex: 1 },
    negotiableBox: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    negotiableText: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary },
    chipsRow: { flexDirection: "row-reverse", gap: 8, paddingEnd: 8 },
    chip: {
      minHeight: 38,
      justifyContent: "center",
      paddingHorizontal: 14,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    chipActive: { backgroundColor: theme.primaryFill, borderColor: theme.primary },
    chipText: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary },
    chipTextActive: { color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
    sectionEditor: { gap: 6, marginTop: 6 },
    sectionHeaderRow: { flexDirection: "row-reverse", gap: 8, alignItems: "center" },
    sectionTitleInput: { flex: 1 },
    sectionRemove: {
      width: 44,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      backgroundColor: theme.surface,
    },
    sectionBodyInput: { minHeight: 110 },
    addSectionButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 46,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.primary,
      backgroundColor: theme.primarySoft,
      marginTop: 6,
    },
    addSectionText: { ...TYPOGRAPHY.body, color: theme.primary, fontFamily: APP_FONT.bold },
    saveButton: {
      minHeight: 54,
      borderRadius: 14,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 20,
      paddingHorizontal: 24,
    },
    saveButtonDisabled: { opacity: 0.6 },
    saveButtonText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
  });
