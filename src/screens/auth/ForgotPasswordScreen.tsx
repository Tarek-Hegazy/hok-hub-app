// src/screens/auth/ForgotPasswordScreen.tsx
//
// نسيت كلمة المرور: بنكتب البريد، سوبابيز تبعت كود من 6 أرقام،
// وبعدها RecoveryCodeScreen بتحقق من الكود وتاخد كلمة المرور الجديدة.

import React, { useMemo, useState } from "react";
import { Text, StyleSheet } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { getCurrentAuthProvider, sendRecoveryLink } from "../../services/authService";
import TurnstileWidget from "../../components/shared/TurnstileWidget";
import { isDarkTheme } from "../../theme/theme";
import AuthScaffold, { AuthPrimaryButton } from "../../components/auth/AuthScaffold";
import AuthField from "../../components/auth/AuthField";

export default function ForgotPasswordScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  // التوكن بيتستهلك مرة واحدة: بنولّد ويدجت جديد بعد أي فشل.
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const resetCaptcha = () => {
    setCaptchaToken(null);
    setCaptchaResetKey((key) => key + 1);
  };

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
    const { error: sendError } = await sendRecoveryLink(clean, captchaToken);
    if (sendError) {
      resetCaptcha();
      setCaptchaFailed(
        String(sendError.message ?? "")
          .toLowerCase()
          .includes("captcha"),
      );
      setError("تعذّر إرسال الكود. راجع البريد وجرّب تاني.");
      setBusy(false);
      return;
    }
    setBusy(false);
    navigation.navigate("RecoveryCode", { email: clean });
  };

  return (
    <AuthScaffold
      title="نسيت كلمة المرور"
      subtitle="اكتب بريدك ونبعتلك كود من 6 أرقام"
      footer="الكود صالح لفترة محدودة وللاستخدام مرة واحدة"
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
      {captchaFailed ? (
        <Text style={styles.captchaRetryText} onPress={() => setCaptchaFailed(false)}>
          إعادة المحاولة
        </Text>
      ) : null}

      <TurnstileWidget
        resetKey={captchaResetKey}
        themeMode={isDarkTheme(theme) ? "dark" : "light"}
        onToken={setCaptchaToken}
      />

      <AuthPrimaryButton
        label="أرسل الكود"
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
    captchaRetryText: {
      alignSelf: "flex-end",
      marginTop: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.goldBorder,
      color: theme.primary,
      fontSize: 13,
      fontWeight: "700",
      writingDirection: "rtl",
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
