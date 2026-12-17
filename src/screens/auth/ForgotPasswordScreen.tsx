// src/screens/auth/ForgotPasswordScreen.tsx
//
// نسيت كلمة المرور: بنكتب البريد، سوبابيز تبعت لينك الاستعادة الافتراضي،
// واللينك بيرجع للتطبيق على شاشة كلمة المرور الجديدة (ResetPasswordScreen).

import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { getCurrentAuthProvider, sendRecoveryLink } from "../../services/authService";
import AuthScaffold, { AuthPrimaryButton } from "../../components/auth/AuthScaffold";
import AuthField from "../../components/auth/AuthField";

export default function ForgotPasswordScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (busy) return;
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setError("اكتب بريد إلكتروني صالح.");
      return;
    }
    setBusy(true);
    setError(null);
    const provider = await getCurrentAuthProvider();
    if (provider === "google") {
      setError("حسابك مسجل بجوجل، ادخل بزرار «المتابعة باستخدام جوجل» ومش محتاج كلمة مرور.");
      setBusy(false);
      return;
    }
    const { error: sendError } = await sendRecoveryLink(clean);
    if (sendError) {
      setError("تعذّر إرسال اللينك. راجع البريد وجرّب تاني.");
      setBusy(false);
      return;
    }
    setEmail(clean);
    setSent(true);
    setBusy(false);
  };

  if (sent) {
    return (
      <AuthScaffold
        title="بص على بريدك"
        subtitle="بعتنالك لينك لتعيين كلمة مرور جديدة"
        footer="لو اللينك ما وصلش، بص في مجلد الرسائل غير المرغوب فيها"
      >
        <View style={styles.sentBox}>
          <Ionicons name="mail-unread-outline" size={42} color={theme.primary} />
          <Text style={styles.sentText}>
            بعتنا لينك إعادة التعيين على {email}. افتح اللينك وهترجع هنا تختار كلمة المرور الجديدة.
          </Text>
        </View>
        <AuthPrimaryButton
          label="فتحت اللينك، كمّل"
          loading={false}
          onPress={() => navigation.navigate("Auth")}
          style={styles.primary}
        />
        <TouchableOpacity
          style={styles.secondary}
          onPress={() => {
            setSent(false);
            setError(null);
          }}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>بريد تاني؟ اكتبه من جديد</Text>
        </TouchableOpacity>
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="نسيت كلمة المرور"
      subtitle="اكتب بريدك ونبعتلك لينك لتعيين كلمة مرور جديدة"
      footer="اللينك صالح لفترة محدودة وللاستخدام مرة واحدة"
    >
      <AuthField
        first
        label="البريد الإلكتروني"
        placeholder="name@example.com"
        keyboardType="email-address"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          if (error) setError(null);
        }}
        error={error}
      />
      <AuthPrimaryButton
        label="أرسل اللينك"
        loading={busy}
        onPress={() => void send()}
        style={styles.primary}
      />
      <Text style={styles.helper}>مش لاقي الإيميل؟ بص في السبام</Text>
    </AuthScaffold>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    primary: { marginTop: 20 },
    sentBox: { alignItems: "center", gap: 12, paddingVertical: 10 },
    sentText: {
      fontFamily: APP_FONT.medium,
      fontSize: 13,
      lineHeight: 21,
      color: theme.textSecondary,
      textAlign: "center",
    },
    helper: {
      marginTop: 10,
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "center",
    },
    secondary: {
      marginTop: 12,
      minHeight: 36,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryText: {
      fontFamily: APP_FONT.medium,
      fontSize: 12,
      color: theme.primary,
    },
  });
