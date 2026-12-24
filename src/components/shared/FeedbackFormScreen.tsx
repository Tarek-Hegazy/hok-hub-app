import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";
import ScreenContainer from "./ScreenContainer";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import NoInternetState from "./NoInternetState";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { useTheme } from "../../context/ThemeContext";
import { RootState } from "../../store/store";
import { supabase } from "../../lib/supabaseClient";
import { ThemeColors } from "../../theme/theme";
import { RADIUS } from "../../theme/layout";
import { TYPOGRAPHY } from "../../theme/typography";
import { APP_FONT } from "../../theme/typography";

interface Props {
  category?: string;
  title: string;
  description: string;
  submitLabel: string;
}

const CATEGORIES = [
  { key: "suggestion", label: "اقتراح" },
  { key: "problem", label: "مشكلة أو عطل" },
  { key: "inquiry", label: "استفسار" },
  { key: "other", label: "أخرى" },
] as const;

// فئات مش من اختيار المستخدم: الشاشة بتيجي مقفولة عليها (زي طلب نسخة من
// بياناته) فمش بنعرض له شرائح يغيّرها.
const FIXED_CATEGORY_LABELS: Record<string, string> = {
  data_request: "طلب نسخة من بياناتي",
};

export default function FeedbackFormScreen({
  category: initialCategory,
  description,
  submitLabel,
}: Props) {
  const fixedLabel = initialCategory ? FIXED_CATEGORY_LABELS[initialCategory] : undefined;
  const [category, setCategory] = useState<string>(
    initialCategory && (fixedLabel || initialCategory === "suggestion")
      ? initialCategory
      : "inquiry",
  );
  const { theme } = useTheme();
  const isConnected = useNetworkStatus();
  const styles = createStyles(theme);
  const bottomPadding = useBottomSafeAreaPadding();
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const [message, setMessage] = useState("");
  const [contactEmail, setContactEmail] = useState(user?.email ?? "");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const cleanMessage = message.trim();
    const cleanEmail = contactEmail.trim().toLowerCase();
    if (cleanMessage.length < 10) {
      Toast.show({ type: "error", text1: "الرسالة قصيرة", text2: "اكتب 10 أحرف على الأقل." });
      return;
    }
    if (cleanMessage.length > 5000) {
      Toast.show({ type: "error", text1: "الرسالة طويلة", text2: "الحد الأقصى 5000 حرف." });
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      Toast.show({
        type: "error",
        text1: "البريد غير صالح",
        text2: "راجع البريد الإلكتروني أو اتركه فارغاً.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("user_feedback").insert({
        user_id: user?.id ?? null,
        category,
        message: cleanMessage,
        contact_email: cleanEmail || user?.email || null,
      });
      if (error) throw error;
      setMessage("");
      Toast.show({
        type: "success",
        text1: "تم إرسال رسالتك",
        text2: "شكراً لمساهمتك في تحسين HOK Hub.",
      });
    } catch {
      Toast.show({ type: "error", text1: "تعذر الإرسال", text2: "تحقق من اتصالك وحاول مرة أخرى." });
    } finally {
      setSubmitting(false);
    }
  };

  // إرسال الطلب محتاج سيرفر، فمن غير نت بنقولها صريحة بدل فورم مش هيشتغل.
  if (isConnected === false) {
    return (
      <ScreenContainer>
        <NoInternetState />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 20 }]}
        >
          <Text style={styles.description}>{description}</Text>
          {fixedLabel ? (
            <>
              <Text style={styles.label}>الموضوع</Text>
              <View style={styles.categoryRow}>
                <View style={[styles.categoryChip, styles.categoryChipActive]}>
                  <Text style={[styles.categoryChipText, styles.categoryChipTextActive]}>
                    {fixedLabel}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>حدد الموضوع</Text>
              <View style={styles.categoryRow}>
                {CATEGORIES.map((item) => (
                  <TouchableOpacity
                    key={item.key}
                    style={[
                      styles.categoryChip,
                      category === item.key && styles.categoryChipActive,
                    ]}
                    onPress={() => setCategory(item.key)}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        category === item.key && styles.categoryChipTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
          <Text style={styles.label}>الوصف</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            style={[styles.input, styles.messageInput]}
            placeholder="اكتب التفاصيل هنا..."
            placeholderTextColor={theme.textMuted}
            multiline
            maxLength={5000}
            textAlign="right"
            textAlignVertical="top"
            accessibilityLabel="الوصف"
          />
          <Text style={styles.label}>البريد الإلكتروني (اختياري)</Text>
          <TextInput
            value={contactEmail}
            onChangeText={setContactEmail}
            style={styles.input}
            placeholder="name@example.com"
            placeholderTextColor={theme.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={254}
            accessibilityLabel="البريد الإلكتروني للتواصل"
          />
          <TouchableOpacity
            style={[styles.submitButton, (submitting || !message.trim()) && styles.disabledButton]}
            onPress={submit}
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
                {submitLabel}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    categoryRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
    categoryChip: {
      minHeight: 40,
      paddingHorizontal: 14,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    categoryChipActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    categoryChipText: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
    },
    categoryChipTextActive: { color: theme.onSelectedFill },
    flex: { flex: 1 },
    content: { padding: 20, gap: 10 },
    title: { ...TYPOGRAPHY.h2, color: theme.textPrimary, textAlign: "right" },
    description: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 8,
    },
    label: {
      ...TYPOGRAPHY.h5,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    input: {
      ...TYPOGRAPHY.body,
      minHeight: 50,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.chip,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    messageInput: { minHeight: 160 },
    submitButton: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 8,
      paddingHorizontal: 20,
      borderRadius: RADIUS.chip,
      backgroundColor: theme.primaryFill,
    },
    disabledButton: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
    submitTextDisabled: { color: theme.textMuted },
    submitText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
  });
