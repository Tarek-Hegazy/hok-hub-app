// src/screens/admin/AdminCarouselScreen.tsx
//
// «تعديل الكاروسيل»: شرائح الرئيسية (carousel_items) — صورة ونص وشارة وزرار
// ووجهة. كل شريحة ليه حالة تشغيل وترتيب ومدة. الوجهة بتتاخد من
// DestinationPicker (قايمة) مش نص مكتوب بإيد.
//
// ملاحظة مهمة: الرئيسية دلوقتي بتعرض ثلاث شرائح مصمّمة جوه الكود
// (BAKED_SLIDES في FeaturedCarousel مع SHOW_REMOTE_CAROUSEL = false)، فالشرائح
// اللي بتتحفظ هنا بتتخزن صح لكن مش بتظهر على الرئيسية غير لما المفتاح ده
// يتفتح — القرار ده لطارق.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useSelector } from "react-redux";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { parseIntegerInRange, sanitizeIntegerText } from "../../lib/numericInput";
import { useTheme } from "../../context/ThemeContext";
import { useImageConfirm } from "../../components/shared/ImageConfirmProvider";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import DestinationPicker from "../../components/admin/DestinationPicker";
import CarouselCardPreview from "../../components/admin/CarouselCardPreview";
import { CarouselItem } from "../../store/slices/carouselSlice";
import { resolveDestination } from "../../services/destinations";
import { uploadImageAnywhere } from "../../lib/storage";
import { RootState } from "../../store/store";

const EMPTY: Partial<CarouselItem> = {
  title: "",
  subtitle: "",
  image_url: "",
  action_type: "none",
  action_value: null,
  badge_text: "",
  button_text: "",
  bullets: [],
  // مكان الزرار الافتراضي: تحت الشمال زي التصميم المعتمد.
  button_x: 4,
  button_y: 77,
  priority: 0,
  is_active: true,
};

const BUCKET = "community-posts";

export default function AdminCarouselScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [items, setItems] = useState<CarouselItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<CarouselItem> | null>(null);
  const [saving, setSaving] = useState(false);
  // نص الأولوية زي ما المستخدم كتبه — بيتحقق قبل الحفظ.
  const [priorityText, setPriorityText] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  // عرض بلوك المعاينة الحيّة — الكارت بيتحسب بنفس نسبة كارت الرئيسية.
  const [previewWidth, setPreviewWidth] = useState(0);
  const userId = useSelector((state: RootState) => state.auth.session?.user?.id) ?? null;

  // مقاس معاينة الصورة، عشان سحب الزرار يتحول لنسبة من الكارت.
  const previewSize = useRef({ w: 1, h: 1 });
  const setButtonPos = (lx: number, ly: number) => {
    const { w, h } = previewSize.current;
    const x = Math.max(0, Math.min(94, (lx / Math.max(1, w)) * 100));
    const y = Math.max(0, Math.min(92, (ly / Math.max(1, h)) * 100));
    setDraft((d) =>
      d ? { ...d, button_x: Math.round(x * 10) / 10, button_y: Math.round(y * 10) / 10 } : d,
    );
  };
  const dragPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) =>
        setButtonPos(event.nativeEvent.locationX, event.nativeEvent.locationY),
      onPanResponderMove: (event) =>
        setButtonPos(event.nativeEvent.locationX, event.nativeEvent.locationY),
    }),
  ).current;

  const confirmImage = useImageConfirm();
  const pickAndUpload = async () => {
    try {
      setUploading(true);
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Toast.show({ type: "error", text1: "محتاج إذن المعرض" });
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.9,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return;
      if (!(await confirmImage(asset.uri, "صورة السلايد"))) return;
      const url = await uploadImageAnywhere(BUCKET, asset.uri, userId ?? "admin");
      setDraft((d) => (d ? { ...d, image_url: url } : d));
      Toast.show({ type: "success", text1: "الصورة اترفعت" });
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : String(uploadError);
      Toast.show({ type: "error", text1: "الرفع فشل", text2: message.slice(0, 90) });
    } finally {
      setUploading(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: loadError } = await supabase
      .from("carousel_items")
      .select("*")
      .order("priority", { ascending: false });
    if (loadError) {
      setError("مقدرتش أقرأ شرائح الكاروسيل: " + loadError.message.slice(0, 80));
      setItems([]);
    } else {
      setItems((data ?? []) as CarouselItem[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!draft) return;
    const priority = parseIntegerInRange(priorityText ?? String(draft.priority ?? 0), 0, 999);
    if (priority === null) {
      Toast.show({ type: "error", text1: "أولوية غير صحيحة", text2: "اكتب رقم صحيح من 0 لـ999." });
      return;
    }
    // العنوان بقى اختياري (طلب طارق ٢٧ ديسمبر): كتير من الصور بيبقى فيها الكلام
    // محروق أصلًا، ومافيش لازمة يتكتب تاني فوقها. الصورة لوحدها هي الإجبارية.
    if (!draft.image_url?.trim()) {
      Toast.show({ type: "error", text1: "ناقص بيانات", text2: "الصورة مطلوبة." });
      return;
    }
    setSaving(true);
    const payload = {
      // العمود في الداتابيز NOT NULL، فالفاضي بيتخزن نص فاضي مش null —
      // والكارت بيعتبر النص الفاضي «مفيش عنوان» فمايرسمش بلوك العنوان.
      title: draft.title?.trim() ?? "",
      subtitle: draft.subtitle?.trim() || null,
      image_url: draft.image_url?.trim(),
      action_type: draft.action_type ?? "none",
      action_value: draft.action_value || null,
      badge_text: draft.badge_text?.trim() || null,
      button_text: draft.button_text?.trim() || null,
      bullets: (draft.bullets ?? []).map((line) => line.trim()).filter((line) => line.length > 0),
      button_x: typeof draft.button_x === "number" ? draft.button_x : 4,
      button_y: typeof draft.button_y === "number" ? draft.button_y : 77,
      design_version: 1,
      priority,
      is_active: draft.is_active !== false,
      updated_at: new Date().toISOString(),
    };
    const { error: saveError } = draft.id
      ? await supabase.from("carousel_items").update(payload).eq("id", draft.id)
      : await supabase.from("carousel_items").insert(payload);
    setSaving(false);
    if (!saveError) setPriorityText(null);
    if (saveError) {
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: saveError.message.slice(0, 90) });
      return;
    }
    setDraft(null);
    await load();
  };

  const remove = async (item: CarouselItem) => {
    const { error: deleteError } = await supabase.from("carousel_items").delete().eq("id", item.id);
    if (deleteError) {
      Toast.show({ type: "error", text1: "مش اتحذف", text2: deleteError.message.slice(0, 90) });
      return;
    }
    await load();
  };

  const toggleActive = async (item: CarouselItem) => {
    const { error: updateError } = await supabase
      .from("carousel_items")
      .update({ is_active: !item.is_active })
      .eq("id", item.id);
    if (updateError) {
      Toast.show({ type: "error", text1: "لم يتم الحفظ" });
      return;
    }
    await load();
  };

  const destinationLabel = useMemo(() => {
    if (!draft?.action_value) return "لا توجد وجهة";
    const resolved = resolveDestination(draft.action_value);
    return resolved?.route ? draft.action_value : draft.action_value;
  }, [draft?.action_value]);

  if (draft) {
    return (
      <View style={styles.container}>
        <CustomHeader
          title={draft.id ? "تعديل شريحة" : "شريحة جديدة"}
          subtitle="كاروسيل الرئيسية"
          canGoBack
        />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>معاينة الشريحة</Text>
          {/* معاينة حيّة بنفس ترتيب كارت الرئيسية: العنوان، العنوان الفرعي،
              السطور، الشارة، والزرار — بتتحدّث مع كل حرف بيتكتب. */}
          <View
            style={styles.livePreview}
            onLayout={(event) => setPreviewWidth(event.nativeEvent.layout.width)}
          >
            {previewWidth > 0 ? <CarouselCardPreview draft={draft} width={previewWidth} /> : null}
          </View>
          <Text style={styles.hint}>هذه معاينة الشريحة كما ستظهر في الرئيسية تمامًا.</Text>

          <Text style={styles.label}>العنوان (اختياري)</Text>
          <TextInput
            value={draft.title ?? ""}
            onChangeText={(value) => setDraft({ ...draft, title: value })}
            style={styles.input}
            placeholder="عنوان الشريحة"
            placeholderTextColor={theme.textMuted}
            maxLength={80}
          />

          <Text style={styles.label}>نص تحت العنوان (اختياري)</Text>
          <TextInput
            value={draft.subtitle ?? ""}
            onChangeText={(value) => setDraft({ ...draft, subtitle: value })}
            style={styles.input}
            placeholder="سطر قصير"
            placeholderTextColor={theme.textMuted}
            maxLength={120}
          />

          <Text style={styles.label}>رابط الصورة</Text>
          <TextInput
            value={draft.image_url ?? ""}
            onChangeText={(value) => setDraft({ ...draft, image_url: value })}
            style={[styles.input, styles.urlInput]}
            placeholder="https://..."
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={styles.uploadButton}
            onPress={() => void pickAndUpload()}
            disabled={uploading}
            accessibilityRole="button"
            accessibilityLabel="رفع صورة"
          >
            {uploading ? (
              <ActivityIndicator color={theme.primary} />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={16} color={theme.primary} />
                <Text style={styles.uploadText}>ارفع صورة من الجهاز</Text>
              </>
            )}
          </TouchableOpacity>

          {draft.image_url ? (
            <>
              <View
                style={styles.previewWrap}
                onLayout={(event) => {
                  previewSize.current = {
                    w: event.nativeEvent.layout.width,
                    h: event.nativeEvent.layout.height,
                  };
                }}
                {...dragPan.panHandlers}
              >
                <ImageWithFallback
                  uri={draft.image_url}
                  style={styles.preview}
                  contentFit="cover"
                />
                {draft.button_text ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.buttonGhost,
                      { left: `${draft.button_x ?? 4}%`, top: `${draft.button_y ?? 77}%` },
                    ]}
                  >
                    <Text style={styles.buttonGhostText} numberOfLines={1}>
                      {draft.button_text}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.hint}>
                اسحب الزرار على الصورة عشان تحدّد مكانه. المكان بيتحفظ بنسبة من الكارت، فبيتظبط على
                أي مقاس شاشة.
              </Text>
            </>
          ) : null}

          <Text style={styles.label}>الشارة (اختياري)</Text>
          <TextInput
            value={draft.badge_text ?? ""}
            onChangeText={(value) => setDraft({ ...draft, badge_text: value })}
            style={styles.input}
            placeholder="شارة اختيارية"
            placeholderTextColor={theme.textMuted}
            maxLength={24}
          />

          <Text style={styles.label}>نص الزرار (اختياري)</Text>
          <TextInput
            value={draft.button_text ?? ""}
            onChangeText={(value) => setDraft({ ...draft, button_text: value })}
            style={styles.input}
            placeholder="استكشف الآن"
            placeholderTextColor={theme.textMuted}
            maxLength={24}
          />

          <Text style={styles.label}>سطور النص تحت العنوان (اختياري)</Text>
          {(draft.bullets ?? []).map((line, index) => (
            <View key={`bullet-${index}`} style={styles.bulletRow}>
              <TextInput
                value={line}
                onChangeText={(value) => {
                  const next = [...(draft.bullets ?? [])];
                  next[index] = value;
                  setDraft({ ...draft, bullets: next });
                }}
                style={[styles.input, styles.bulletInput]}
                placeholder={`سطر ${index + 1}`}
                placeholderTextColor={theme.textMuted}
                maxLength={48}
              />
              <TouchableOpacity
                style={styles.bulletRemove}
                onPress={() => {
                  const next = (draft.bullets ?? []).filter((_, i) => i !== index);
                  setDraft({ ...draft, bullets: next });
                }}
                accessibilityRole="button"
                accessibilityLabel="احذف السطر"
              >
                <Ionicons name="close" size={16} color={theme.error} />
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity
            style={styles.addLine}
            onPress={() => setDraft({ ...draft, bullets: [...(draft.bullets ?? []), ""] })}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={14} color={theme.primary} />
            <Text style={styles.addLineText}>زود سطر</Text>
          </TouchableOpacity>

          <Text style={styles.label}>وجهة الزرار</Text>
          <TouchableOpacity
            style={styles.destinationRow}
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
          >
            <Ionicons name="map-outline" size={14} color={theme.primary} />
            <Text style={styles.destinationText} numberOfLines={1}>
              {destinationLabel}
            </Text>
            <Ionicons name="chevron-back" size={14} color={theme.textMuted} />
          </TouchableOpacity>

          <View style={styles.switchRow}>
            <Text style={styles.label}>مفعّلة</Text>
            <Switch
              value={draft.is_active !== false}
              onValueChange={(value) => setDraft({ ...draft, is_active: value })}
              trackColor={{ false: theme.surfaceElevated, true: theme.primary }}
              thumbColor={theme.textPrimary}
              ios_backgroundColor={theme.surfaceElevated}
            />
          </View>

          <Text style={styles.label}>الترتيب (الأكبر يظهر الأول)</Text>
          <TextInput
            value={priorityText ?? String(draft.priority ?? 0)}
            onChangeText={(value) => setPriorityText(sanitizeIntegerText(value, 3))}
            style={styles.input}
            keyboardType="number-pad"
          />

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.disabledButton]}
            onPress={() => void save()}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving ? (
              <ActivityIndicator color={theme.onPrimaryFill} />
            ) : (
              <Text style={styles.primaryText}>حفظ</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.ghostButton}
            onPress={() => setDraft(null)}
            accessibilityRole="button"
          >
            <Text style={styles.ghostText}>إلغاء</Text>
          </TouchableOpacity>
        </ScrollView>

        <DestinationPicker
          visible={pickerOpen}
          value={draft.action_value ?? null}
          onClose={() => setPickerOpen(false)}
          onPick={(value) => setDraft({ ...draft, action_type: "navigate", action_value: value })}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CustomHeader title="تعديل الكاروسيل" subtitle="شرائح الرئيسية" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.noteBanner}>
          <Ionicons name="information-circle-outline" size={15} color={theme.primary} />
          <Text style={styles.noteText}>
            تُحفظ الشرائح هنا، وتعرض الرئيسية حاليًا ثلاث شرائح مصممة داخل التطبيق. تشغيل هذه الشرائح
            على الرئيسية قرار منفصل.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setDraft({ ...EMPTY })}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>إضافة شريحة</Text>
        </TouchableOpacity>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : error ? (
          <Text style={styles.warnText}>{error}</Text>
        ) : items.length === 0 ? (
          <Text style={styles.warnText}>لا توجد شرائح مسجلة.</Text>
        ) : (
          items.map((item) => (
            <View key={item.id} style={styles.card}>
              <ImageWithFallback uri={item.image_url} style={styles.thumb} contentFit="cover" />
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {item.is_active ? "مفعّلة" : "موقوفة"} · ترتيب {item.priority}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {item.action_value ?? "بدون وجهة"}
                </Text>
              </View>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  onPress={() => void toggleActive(item)}
                  style={styles.iconButton}
                  accessibilityRole="button"
                  accessibilityLabel="تشغيل أو إيقاف"
                >
                  <Ionicons
                    name={item.is_active ? "pause-outline" : "play-outline"}
                    size={15}
                    color={theme.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setDraft(item)}
                  style={styles.iconButton}
                  accessibilityRole="button"
                  accessibilityLabel="تعديل"
                >
                  <Ionicons name="create-outline" size={15} color={theme.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void remove(item)}
                  style={styles.iconButton}
                  accessibilityRole="button"
                  accessibilityLabel="حذف"
                >
                  <Ionicons name="trash-outline" size={15} color={theme.error} />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.sm, paddingTop: SCREEN_TOP_GAP },
    noteBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.sm,
    },
    noteText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    label: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    input: {
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.inputBackground,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      textAlign: "right",
      writingDirection: "rtl",
    },
    urlInput: { writingDirection: "ltr", textAlign: "left" },
    preview: {
      width: "100%",
      height: 120,
      borderRadius: RADIUS.md,
      backgroundColor: theme.surfaceElevated,
    },
    previewWrap: { position: "relative" },
    livePreview: { alignItems: "center", marginBottom: SPACING.sm },
    buttonGhost: {
      position: "absolute",
      maxWidth: 150,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    buttonGhostText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.onPrimaryFill,
    },
    hint: {
      marginTop: 6,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    uploadButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET,
      marginTop: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    uploadText: { fontFamily: APP_FONT.regular, fontSize: TYPE.label, color: theme.primary },
    bulletRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    bulletInput: { flex: 1 },
    bulletRemove: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
    },
    addLine: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      minHeight: MIN_TOUCH_TARGET,
      marginTop: 4,
      marginBottom: SPACING.sm,
    },
    addLineText: { fontFamily: APP_FONT.regular, fontSize: TYPE.label, color: theme.primary },
    destinationRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    destinationText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    switchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: MIN_TOUCH_TARGET,
    },
    primaryButton: {
      minHeight: MIN_TOUCH_TARGET + 4,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      marginTop: SPACING.xs,
    },
    primaryText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    disabledButton: { opacity: 0.6 },
    ghostButton: {
      minHeight: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    ghostText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    center: { paddingVertical: SPACING.xl, alignItems: "center" },
    warnText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.warning,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      padding: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    thumb: {
      width: 64,
      height: 44,
      borderRadius: RADIUS.sm,
      backgroundColor: theme.surfaceElevated,
    },
    cardInfo: { flex: 1, gap: 2 },
    cardTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cardMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cardActions: { flexDirection: "row-reverse", gap: 4 },
    iconButton: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
  });
