// src/screens/ContactScreen.tsx
//
// «تواصل معنا»: بطاقة المطوّر + طرق التواصل السريعة + نموذج رسالة.
// الرسالة بتتحفظ في user_feedback بنفس الشكل اللي لوحة الأدمن بتقراه
// (AdminMessagesScreen → admin_list_feedback)، فالرسالة بتوصل لطارق في
// «رسائل التطبيق» مع الإيميل والتاريخ.
//
// التايبوجرافي كله صغير عن قصد ما عدا مربع الرسالة، عشان الرسالة تاخد أكبر
// مساحة في الشاشة.

import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useBottomSafeAreaPadding } from "../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../context/ThemeContext";
import { RootState } from "../store/store";
import { supabase } from "../lib/supabaseClient";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../theme/layout";

const DEVELOPER_NAME = "طارق حجازي";
const DEVELOPER_EMAIL = "tarek95506@gmail.com";
const WHATSAPP_URL = "https://wa.me/201021320018";
// TODO(طارق): لينك صفحة الفيسبوك لسه مجاش. سايبه فاضي عن قصد — الشيب بيظهر
// لوحده أول ما اللينك يتحط، ومش بنخمّن لينك.
const FACEBOOK_URL = "https://www.facebook.com/HOKHubArab/";

const MESSAGE_MAX = 500;

const CATEGORIES = [
  { key: "inquiry", label: "استفسار" },
  { key: "problem", label: "مشكلة" },
  { key: "suggestion", label: "اقتراح" },
  { key: "other", label: "أخرى" },
] as const;

export default function ContactScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const bottomPadding = useBottomSafeAreaPadding();
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);

  const signedInEmail = user?.email ?? "";
  const [category, setCategory] = useState<string>("inquiry");
  const [message, setMessage] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const email = signedInEmail || guestEmail;
  const open = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Toast.show({ type: "error", text1: "مش قادر أفتح الرابط" });
    }
  };

  const submit = async () => {
    const cleanMessage = message.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanMessage.length < 10) {
      Toast.show({ type: "error", text1: "الرسالة قصيرة", text2: "اكتب ١٠ أحرف على الأقل." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      Toast.show({ type: "error", text1: "محتاج إيميل صحيح", text2: "عشان نقدر نرد عليك." });
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("user_feedback").insert({
        user_id: user?.id ?? null,
        category,
        message: cleanMessage,
        contact_email: cleanEmail,
      });
      if (error) throw error;
      setMessage("");
      setSent(true);
      Toast.show({ type: "success", text1: "وصلت الرسالة", text2: "هنرد على إيميلك." });
    } catch {
      Toast.show({ type: "error", text1: "مش اتبعتت", text2: "جرّب تاني بعد شوية." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 20 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.devCard}>
            <View style={styles.devAvatar}>
              <Ionicons name="code-slash" size={18} color={theme.primary} />
            </View>
            <View style={styles.devText}>
              <Text style={styles.devName}>{DEVELOPER_NAME}</Text>
              <Text style={styles.devRole}>مطوّر HOK Hub</Text>
            </View>
          </View>

          <Text style={styles.hint}>
            أسرع طريقة للتواصل هي من هنا في التطبيق أو على واتساب. أي رسالة بتوصلني مباشرة.
          </Text>

          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => void open(WHATSAPP_URL)}
              accessibilityRole="button"
              accessibilityLabel="واتساب"
            >
              <Ionicons name="logo-whatsapp" size={13} color={theme.whatsapp} />
              <Text style={styles.quickText}>واتساب</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => void open(`mailto:${DEVELOPER_EMAIL}`)}
              accessibilityRole="button"
              accessibilityLabel="البريد الإلكتروني"
            >
              <Ionicons name="mail-outline" size={13} color={theme.primary} />
              <Text style={styles.quickText}>البريد</Text>
            </TouchableOpacity>
          </View>

          {FACEBOOK_URL ? (
            <TouchableOpacity
              style={styles.linkRow}
              onPress={() => void open(FACEBOOK_URL)}
              accessibilityRole="link"
              accessibilityLabel="صفحة HOK Hub على فيسبوك"
            >
              <Ionicons name="chevron-back" size={14} color={theme.textMuted} />
              <View style={styles.linkText}>
                <Text style={styles.linkTitle}>صفحة هوك هب على فيسبوك</Text>
                <Text style={styles.linkSub}>HOKHubArab@</Text>
              </View>
              <View style={styles.linkIcon}>
                <Ionicons name="logo-facebook" size={16} color={theme.primary} />
              </View>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.talkButton}
            onPress={() => void open(WHATSAPP_URL)}
            accessibilityRole="button"
          >
            <Ionicons name="chatbubbles-outline" size={15} color={theme.onPrimaryFill} />
            <Text style={styles.talkText}>كلّم المطور</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <Text style={styles.label}>نوع الاستفسار</Text>
          <View style={styles.categoryRow}>
            {CATEGORIES.map((item) => {
              const active = category === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.categoryChip, active && styles.categoryChipActive]}
                  onPress={() => setCategory(item.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.messageHead}>
            <Text style={styles.label}>محتوى الرسالة</Text>
            <Text style={styles.counter}>
              {message.length}/{MESSAGE_MAX}
            </Text>
          </View>
          <TextInput
            value={message}
            onChangeText={setMessage}
            style={styles.messageInput}
            placeholder="اكتب رسالتك هنا..."
            placeholderTextColor={theme.textMuted}
            multiline
            maxLength={MESSAGE_MAX}
            textAlign="right"
            textAlignVertical="top"
            accessibilityLabel="محتوى الرسالة"
          />

          <View style={styles.emailRow}>
            <Text style={styles.label}>الإيميل للرد</Text>
            {signedInEmail ? (
              <View style={styles.lockChip}>
                <Ionicons name="lock-closed" size={9} color={theme.textMuted} />
                <Text style={styles.lockText}>من حسابك</Text>
              </View>
            ) : null}
          </View>
          <TextInput
            value={email}
            onChangeText={signedInEmail ? undefined : setGuestEmail}
            editable={!signedInEmail}
            style={[styles.input, !!signedInEmail && styles.inputLocked]}
            placeholder="name@example.com"
            placeholderTextColor={theme.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={254}
            accessibilityLabel="البريد الإلكتروني للرد"
          />

          <TouchableOpacity
            style={[styles.submitButton, (submitting || !message.trim()) && styles.disabledButton]}
            onPress={() => void submit()}
            disabled={submitting || !message.trim()}
            accessibilityRole="button"
          >
            {submitting ? (
              <ActivityIndicator color={theme.onPrimaryFill} />
            ) : (
              <Text
                style={[
                  styles.submitText,
                  (submitting || !message.trim()) && styles.submitTextDisabled,
                ]}
              >
                إرسال الرسالة
              </Text>
            )}
          </TouchableOpacity>

          {sent ? (
            <View style={styles.sentBox}>
              <Ionicons name="checkmark-circle-outline" size={14} color={theme.primary} />
              <Text style={styles.sentText}>
                وصلت، شكرًا{profile?.username ? ` يا ${profile.username}` : ""}. الرد هيكون على
                إيميلك.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { padding: SPACING.lg, gap: SPACING.sm },
    devCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    devAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldRim,
      backgroundColor: theme.surface,
    },
    devText: { flex: 1, gap: 1 },
    devName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    devRole: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    hint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingHorizontal: 2,
    },
    linkRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      marginTop: SPACING.sm,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.sm + 2,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      minHeight: 48,
    },
    linkIcon: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.goldWash,
    },
    linkText: { flex: 1, alignItems: "flex-end" },
    linkTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    linkSub: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      direction: "ltr",
    },
    quickRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 },
    quickChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      minHeight: MIN_TOUCH_TARGET - 6,
      paddingHorizontal: SPACING.sm + 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    quickText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    talkButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET + 4,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    talkText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    divider: {
      height: BORDER.hairline,
      backgroundColor: theme.goldHairline,
      marginVertical: SPACING.xs,
    },
    label: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    categoryRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 },
    categoryChip: {
      minHeight: 28,
      justifyContent: "center",
      paddingHorizontal: SPACING.sm + 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    categoryChipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    categoryText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    categoryTextActive: { color: theme.onPrimary },
    messageHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    counter: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "ltr",
    },
    messageInput: {
      minHeight: 190,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.inputBackground,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      textAlign: "right",
      writingDirection: "rtl",
    },
    emailRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: SPACING.xs },
    lockChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: RADIUS.xs,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    lockText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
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
      fontSize: TYPE.label,
      textAlign: "right",
      writingDirection: "ltr",
    },
    inputLocked: { color: theme.textSecondary, backgroundColor: theme.surface },
    submitButton: {
      minHeight: MIN_TOUCH_TARGET + 4,
      alignItems: "center",
      justifyContent: "center",
      marginTop: SPACING.xs,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    disabledButton: {
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    submitText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    submitTextDisabled: { color: theme.textMuted },
    sentBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      backgroundColor: theme.surface,
    },
    sentText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
