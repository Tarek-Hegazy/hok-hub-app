// src/screens/admin/AdminPushScreen.tsx

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { logAppError } from "../../lib/errorLog";
import PageHeader from "../../components/shared/PageHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";

interface DestinationOption {
  key: string;
  label: string;
  /** قيمة الديب لينك اللي بتتبعت. null معناها إن الوجهة محتاجة اختيار بطل/معدة. */
  deeplink: string | null;
  /** نوع الاختيار المطلوب: hero أو item. */
  needsPick?: "hero" | "item";
  /** نوع الإشعار اللي بيتحدد من القسم — مفيش اختيار يدوي للأدمن. */
  kind: string;
}

// الوجهات اللي الأدمن بيختار منها بدل ما يكتب نص حر ويكتبه غلط.
const DESTINATIONS: DestinationOption[] = [
  { key: "home", label: "الرئيسية", deeplink: "الرئيسية", kind: "admin" },
  { key: "heroes", label: "الأبطال", deeplink: "HeroesList", kind: "heroes" },
  { key: "hero", label: "بطل معيّن", deeplink: null, needsPick: "hero", kind: "heroes" },
  { key: "items", label: "المعدات", deeplink: "ItemsList", kind: "items" },
  { key: "item", label: "معدة معيّنة", deeplink: null, needsPick: "item", kind: "items" },
  { key: "emblems", label: "أركانا", deeplink: "EmblemsList", kind: "emblems" },
  { key: "spells", label: "تعويذة", deeplink: "SpellsList", kind: "spells" },
  { key: "teams", label: "الفرق", deeplink: "الفرق", kind: "teamMessages" },
  { key: "codes", label: "أكواد الاسترداد", deeplink: "RedeemCodes", kind: "codes" },
  { key: "compare", label: "مقارنة البيلد", deeplink: "BuildCompare", kind: "events" },
  { key: "tier", label: "تير ليست", deeplink: "TierList", kind: "events" },
  { key: "ranking", label: "ترتيب الأبطال", deeplink: "HeroRanking", kind: "events" },
  { key: "updates", label: "التحديثات والباتشات", deeplink: "Updates", kind: "events" },
  { key: "community", label: "المجتمع", deeplink: "Community", kind: "events" },
  { key: "charge", label: "الشحن", deeplink: "Store", kind: "partners" },
];

/** اسم عربي من عمود jsonb متعدد اللغات ({ ar, en }) أو من نص عادي. */
function displayName(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const candidate = record.ar ?? record.arabic ?? record.en;
    if (typeof candidate === "string") return candidate;
  }
  return "";
}

interface SendResult {
  sent: number;
  failed: number;
  targeted: number;
  skipped?: number;
  adminDevices?: number;
}

export default function AdminPushScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<{ goBack: () => void }>();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [destination, setDestination] = useState("home");
  const [picked, setPicked] = useState<{ id: string; name: string; image?: string } | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerRows, setPickerRows] = useState<
    { id: string; name: string; hint?: string; image?: string }[]
  >([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const activeDestination = useMemo(
    () => DESTINATIONS.find((item) => item.key === destination) ?? DESTINATIONS[0],
    [destination],
  );

  // القيمة اللي بتتبعت فعلًا: إما اسم شاشة جاهز، أو معرّف البطل/المعدة اللي
  // اتاختار من البيكر (hero/507 أو item/39) — والكلاينت بيفهم الشكلين.
  const deeplinkValue = useMemo(() => {
    if (!activeDestination) return "";
    if (activeDestination.needsPick) {
      return picked ? `${activeDestination.needsPick}/${picked.id}` : "";
    }
    return activeDestination.deeplink ?? "";
  }, [activeDestination, picked]);

  // تحميل قايمة الأبطال/المعدات لما الأدمن يفتح البيكر بس.
  useEffect(() => {
    const kind = activeDestination?.needsPick;
    setPicked(null);
    setPickerQuery("");
    if (!kind) {
      setPickerRows([]);
      return;
    }
    let cancelled = false;
    setPickerLoading(true);
    const query =
      kind === "hero"
        ? supabase.from("heroes").select("id,name,role,image_url").order("name").limit(400)
        : supabase.from("equipment").select("id,name,image_url").order("name").limit(400);
    void query.then(({ data, error }) => {
      if (cancelled) return;
      setPickerLoading(false);
      if (error || !data) return;
      setPickerRows(
        (data as { id: string | number; name?: unknown; role?: unknown; image_url?: string }[]).map(
          (row) => ({
            id: String(row.id),
            // الأسماء في الداتابيز jsonb ({ar,en}) — لازم تتحوّل لنص قبل الرسم،
            // وإلا React بيرمي "Objects are not valid as a React child".
            name: displayName(row.name),
            hint: displayName(row.role) || undefined,
            image: row.image_url ?? undefined,
          }),
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [activeDestination]);

  const visiblePickerRows = useMemo(() => {
    const q = pickerQuery.trim();
    if (!q) return pickerRows.slice(0, 40);
    return pickerRows.filter((row) => row.name.includes(q)).slice(0, 40);
  }, [pickerQuery, pickerRows]);

  const send = useCallback(async () => {
    if (sending) return;
    if (!title.trim() || !body.trim()) {
      Toast.show({ type: "error", text1: "العنوان والوصف مطلوبين" });
      return;
    }
    if (activeDestination?.needsPick && !picked) {
      Toast.show({
        type: "error",
        text1: activeDestination.needsPick === "hero" ? "اختار البطل الأول" : "اختار المعدة الأول",
      });
      return;
    }
    setSending(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("send-push", {
        body: {
          title: title.trim(),
          body: body.trim(),
          deeplink: deeplinkValue,
          // النوع بيتحدد من القسم اللي الإشعار بيفتحه — مفيش اختيار يدوي.
          // «الرئيسية» بس هي اللي بتتبعت كإشعار إداري بيعدّي على التفضيلات.
          kind: activeDestination?.kind ?? "admin",
          // صورة الإشعار بتاخد صورة البطل/المعدة اللي اتاختارت.
          imageUrl: picked?.image,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      const sent = Number(data?.sent ?? 0);
      const failed = Number(data?.failed ?? 0);
      const targeted = Number(data?.targeted ?? 0);
      const adminDevices = Number(data?.adminDevices ?? 0);
      setResult({
        sent,
        failed,
        targeted,
        skipped: Number(data?.skipped ?? 0),
        adminDevices,
      });
      // أي إرسال مش سليم بيتسجل في سجل الأخطاء عشان يظهر في لوحة الأخطاء
      // ويتصورها الأدمن بدل ما يفضل يخمّن الإشعار وصل ولا لأ.
      if (targeted === 0) {
        void logAppError({
          errorType: "push_send",
          message: "إشعار جماعي: لا توجد أجهزة مسجلة — لم يُرسل الإشعار إلى أي مستخدم",
          screen: "AdminPush",
        });
      } else if (failed > 0) {
        void logAppError({
          errorType: "push_send",
          message: `إشعار جماعي: ${failed} من ${targeted} فشلوا`,
          screen: "AdminPush",
        });
      }
      if (adminDevices === 0) {
        void logAppError({
          errorType: "push_send",
          message: "إشعار جماعي: جهاز الأدمن نفسه مش مسجل للإشعارات — الإشعار مش هيوصلك للتأكيد",
          screen: "AdminPush",
        });
      }
      Toast.show({ type: "success", text1: "تم الإرسال" });
    } catch (error) {
      void logAppError({
        errorType: "push_send",
        message: `فشل إرسال إشعار جماعي: ${error instanceof Error ? error.message : String(error)}`,
        stack: error instanceof Error ? (error.stack ?? null) : null,
        screen: "AdminPush",
      });
      Toast.show({
        type: "error",
        text1: "فشل الإرسال",
        text2: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setSending(false);
    }
  }, [activeDestination, body, deeplinkValue, picked, sending, title]);

  return (
    // الشاشة كانت بتبدأ بـScrollView على طول من غير خلفية ولا هيدر، فالنص
    // الأبيض كان بيقع على أبيض في الدارك، والمساحة تحت أزرار النظام كانت
    // من غير خلفية. الخلفية بقت من الثيم والهيدر موحّد.
    <View style={styles.root}>
      <PageHeader
        title="إشعار جماعي"
        leading={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-forward" size={26} color={theme.primary} />
          </TouchableOpacity>
        }
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 48 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>
          بيتبعت لكل الأجهزة المسجلة — إشعار إداري بيوصل حتى للي قافل الإشعارات.
        </Text>

        <Text style={styles.label}>العنوان</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="مثال: تحديث جديد في هوك هب"
          placeholderTextColor={theme.textMuted}
          maxLength={80}
          textAlign="right"
        />

        <Text style={styles.label}>الوصف</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          value={body}
          onChangeText={setBody}
          placeholder="اكتب نص الإشعار"
          placeholderTextColor={theme.textMuted}
          multiline
          maxLength={240}
          textAlign="right"
        />

        <Text style={styles.label}>الإشعار يفتح فين؟</Text>
        <Text style={styles.hint}>
          اختار الشاشة اللي هتفتح لما حد يدوس على الإشعار. لو اخترت «بطل معيّن» أو «معدة معيّنة»
          هتختار البطل أو المعدة من القايمة، والإشعار هيفتح صفحته على طول.
        </Text>
        <View style={styles.chips}>
          {DESTINATIONS.map((item) => {
            const selected = item.key === destination;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.chip, selected && styles.chipSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setDestination(item.key)}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {activeDestination?.needsPick && (
          <View style={styles.pickerBox}>
            {picked ? (
              <View style={styles.pickedRow}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="إلغاء الاختيار"
                  onPress={() => setPicked(null)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={20} color={theme.textMuted} />
                </TouchableOpacity>
                {picked.image ? (
                  <Image source={{ uri: picked.image }} style={styles.pickedImage} />
                ) : null}
                <Text style={styles.pickedText} numberOfLines={1}>
                  {picked.name}
                </Text>
              </View>
            ) : (
              <>
                <TextInput
                  style={styles.input}
                  value={pickerQuery}
                  onChangeText={setPickerQuery}
                  placeholder={
                    activeDestination.needsPick === "hero" ? "دوّر على بطل" : "دوّر على معدة"
                  }
                  placeholderTextColor={theme.textMuted}
                  textAlign="right"
                />
                {pickerLoading ? (
                  <ActivityIndicator style={styles.pickerSpinner} color={theme.primary} />
                ) : (
                  <ScrollView style={styles.pickerList} nestedScrollEnabled>
                    {visiblePickerRows.map((row) => (
                      <TouchableOpacity
                        key={row.id}
                        style={styles.pickerRow}
                        accessibilityRole="button"
                        onPress={() => setPicked({ id: row.id, name: row.name, image: row.image })}
                      >
                        <Text style={styles.pickerRowName} numberOfLines={1}>
                          {row.name}
                        </Text>
                        {row.hint ? <Text style={styles.pickerRowHint}>{row.hint}</Text> : null}
                      </TouchableOpacity>
                    ))}
                    {visiblePickerRows.length === 0 && (
                      <Text style={styles.pickerEmpty}>لا توجد نتائج</Text>
                    )}
                  </ScrollView>
                )}
              </>
            )}
          </View>
        )}

        <TouchableOpacity
          style={[styles.sendButton, sending && styles.sendButtonBusy]}
          accessibilityRole="button"
          onPress={() => void send()}
          disabled={sending}
        >
          {sending ? (
            <ActivityIndicator color={theme.onPrimaryFill} />
          ) : (
            <>
              {/* RTL: أيقونة الإرسال بتشاور ناحية الشمال (اتجاه القراءة)، فمعكوسة
              أفقيًا. الترتيب أصلاً صح (الأيقونة في بداية الصف على اليمين). */}
              <Ionicons
                name="send"
                size={17}
                color={theme.onPrimaryFill}
                style={{ transform: [{ scaleX: -1 }] }}
              />
              <Text style={styles.sendButtonText}>إرسال</Text>
            </>
          )}
        </TouchableOpacity>

        {result && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>نتيجة الإرسال</Text>
            <View style={styles.resultRow}>
              <Text style={styles.resultValue}>{result.sent}</Text>
              <Text style={styles.resultLabel}>تم إرسالها</Text>
            </View>
            <View style={styles.resultRow}>
              <Text style={styles.resultValue}>{result.failed}</Text>
              <Text style={styles.resultLabel}>فشلت</Text>
            </View>
            <View style={styles.resultRow}>
              <Text style={styles.resultValue}>{result.targeted}</Text>
              <Text style={styles.resultLabel}>أجهزة مستهدفة</Text>
            </View>
            {typeof result.skipped === "number" && (
              <View style={styles.resultRow}>
                <Text style={styles.resultValue}>{result.skipped}</Text>
                <Text style={styles.resultLabel}>اتخطّت (نوع مقفول أو توكن غير صالح)</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.md, paddingBottom: 48, paddingTop: SCREEN_TOP_GAP },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 20,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 18,
      color: theme.textSecondary,
      marginTop: 4,
      marginBottom: SPACING.md,
      textAlign: "right",
      writingDirection: "rtl",
    },
    label: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      color: theme.textPrimary,
      marginTop: 12,
      marginBottom: 6,
      textAlign: "right",
      writingDirection: "rtl",
    },
    input: {
      minHeight: MIN_TOUCH_TARGET,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.sm ?? 10,
      backgroundColor: theme.surface,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontFamily: APP_FONT.regular,
      fontSize: 14,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    inputMultiline: { minHeight: 92, textAlignVertical: "top" },
    hint: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      lineHeight: 17,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 8,
    },
    pickerBox: { marginTop: 8 },
    pickerSpinner: { marginTop: 12 },
    pickerList: { maxHeight: 220, marginTop: 8 },
    pickerRow: {
      minHeight: MIN_TOUCH_TARGET,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingHorizontal: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    pickerRowName: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    pickerRowHint: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textMuted,
    },
    pickerEmpty: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      color: theme.textMuted,
      textAlign: "center",
      paddingVertical: 12,
    },
    pickedRow: {
      minHeight: MIN_TOUCH_TARGET,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: theme.primary,
      borderRadius: RADIUS.sm ?? 10,
      backgroundColor: theme.surface,
    },
    pickedImage: { width: 32, height: 32, borderRadius: 8 },
    pickedText: {
      flex: 1,
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    chips: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: "center",
      paddingHorizontal: 12,
      borderRadius: RADIUS.sm ?? 10,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    chipSelected: { borderColor: theme.primary, backgroundColor: `${theme.primary}1A` },
    chipText: { fontFamily: APP_FONT.regular, fontSize: 13, color: theme.textSecondary },
    chipTextSelected: { color: theme.primary, fontFamily: APP_FONT.semibold },
    sendButton: {
      marginTop: SPACING.md,
      minHeight: 46,
      borderRadius: RADIUS.md ?? 12,
      backgroundColor: theme.primaryFill,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    sendButtonBusy: { opacity: 0.6 },
    // لون النص لازم يطابق خلفية الزرار: الخلفية `primary` فاللون `onPrimary`.
    // كان `onPrimaryFill` (اللون اللي ييجي فوق `primaryFill`) — في اللايت
    // الأسود على البني = مش مقروء، وفي الدارك كان بالصدفة صح.
    sendButtonText: { fontFamily: APP_FONT.bold, fontSize: 15, color: theme.onPrimaryFill },
    resultCard: {
      marginTop: SPACING.md,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.md ?? 12,
      backgroundColor: theme.surface,
      padding: 12,
    },
    resultTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 14,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 6,
    },
    resultRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      paddingVertical: 4,
    },
    resultValue: { fontFamily: APP_FONT.bold, fontSize: 14, color: theme.primary },
    resultLabel: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
