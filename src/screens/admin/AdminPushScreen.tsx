// src/screens/admin/AdminPushScreen.tsx

import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { NOTIFICATION_KINDS, NotificationKind } from "../../lib/notificationPrefs";
import { logAppError } from "../../lib/errorLog";
import PageHeader from "../../components/shared/PageHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";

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
  const [deeplink, setDeeplink] = useState("");
  const [kind, setKind] = useState<NotificationKind>("events");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const send = useCallback(async () => {
    if (sending) return;
    if (!title.trim() || !body.trim()) {
      Toast.show({ type: "error", text1: "العنوان والوصف مطلوبين" });
      return;
    }
    setSending(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("send-push", {
        body: { title: title.trim(), body: body.trim(), deeplink: deeplink.trim(), kind },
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
          message: "إشعار جماعي: مفيش أجهزة مسجلة — الإشعار مابعتش لأي حد",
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
  }, [body, deeplink, kind, sending, title]);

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
          بيتبعت لكل الأجهزة المسجلة اللي مفعّلة نوع الإشعار المختار. اللي قافل النوع مش هيوصله.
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

        <Text style={styles.label}>ديب لينك (اختياري)</Text>
        <TextInput
          style={styles.input}
          value={deeplink}
          onChangeText={setDeeplink}
          placeholder="ItemsList أو المعدات أو hokhub://ItemsList"
          placeholderTextColor={theme.textMuted}
          autoCapitalize="none"
          textAlign="right"
        />

        <Text style={styles.label}>نوع الإشعار</Text>
        <View style={styles.chips}>
          {NOTIFICATION_KINDS.map((item) => {
            const selected = item.key === kind;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.chip, selected && styles.chipSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setKind(item.key)}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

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
    content: { padding: SPACING.md, paddingBottom: 48 },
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
      backgroundColor: theme.primary,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    sendButtonBusy: { opacity: 0.6 },
    // لون النص لازم يطابق خلفية الزرار: الخلفية `primary` فاللون `onPrimary`.
    // كان `onPrimaryFill` (اللون اللي ييجي فوق `primaryFill`) — في اللايت
    // الأسود على البني = مش مقروء، وفي الدارك كان بالصدفة صح.
    sendButtonText: { fontFamily: APP_FONT.bold, fontSize: 15, color: theme.onPrimary },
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
