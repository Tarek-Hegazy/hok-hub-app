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
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";
import ScreenContainer from "./ScreenContainer";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../../context/ThemeContext";
import { RootState } from "../../store/store";
import { supabase } from "../../lib/supabaseClient";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";

interface Props {
  category: "contact" | "suggestion";
  title: string;
  description: string;
  submitLabel: string;
}

export default function FeedbackFormScreen({ category, title, description, submitLabel }: Props) {
  const { theme } = useTheme();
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
      Toast.show({ type: "error", text1: "البريد غير صالح", text2: "راجع البريد الإلكتروني أو اتركه فارغاً." });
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
        text1: category === "contact" ? "تم إرسال رسالتك" : "تم إرسال اقتراحك",
        text2: "شكراً لمساهمتك في تحسين HOK Hub.",
      });
    } catch (error) {
      console.warn("Feedback form submission failed:", error);
      Toast.show({ type: "error", text1: "تعذر الإرسال", text2: "تحقق من اتصالك وحاول مرة أخرى." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 20 }]}
        >
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
          <Text style={styles.label}>{category === "contact" ? "رسالتك" : "اقتراحك"}</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            style={[styles.input, styles.messageInput]}
            placeholder={category === "contact" ? "اكتب رسالتك هنا..." : "اكتب اقتراحك هنا..."}
            placeholderTextColor={theme.textMuted}
            multiline
            maxLength={5000}
            textAlign="right"
            textAlignVertical="top"
            accessibilityLabel={category === "contact" ? "رسالتك" : "اقتراحك"}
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
            {submitting ? <ActivityIndicator color={theme.background} /> : <Text style={styles.submitText}>{submitLabel}</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, gap: 10 },
  title: { ...TYPOGRAPHY.h2, color: theme.textPrimary, textAlign: "right" },
  description: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "right", writingDirection: "rtl", marginBottom: 8 },
  label: { ...TYPOGRAPHY.h5, color: theme.textPrimary, textAlign: "right", writingDirection: "rtl" },
  input: {
    ...TYPOGRAPHY.body,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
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
    borderRadius: 10,
    backgroundColor: theme.primary,
  },
  disabledButton: { opacity: 0.55 },
  submitText: { ...TYPOGRAPHY.button, color: theme.background },
});
