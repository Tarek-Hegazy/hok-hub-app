// src/screens/auth/AuthScreen.tsx
//
// Email and password sign-in, styled to the approved login mockup: the hex
// mark, the title over its line, the two labelled fields with their inline
// errors, the gold gradient button, and the note at the foot.

import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { signInWithGoogle, signInWithEmail } from "../../services/authService";
import TurnstileWidget from "../../components/shared/TurnstileWidget";
import { isDarkTheme } from "../../theme/theme";
import AuthScaffold, { AuthPrimaryButton } from "../../components/auth/AuthScaffold";
import AuthField from "../../components/auth/AuthField";

const LoginSchema = Yup.object().shape({
  email: Yup.string().email("صيغة بريد إلكتروني غير صالحة").required("البريد الإلكتروني مطلوب"),
  password: Yup.string().required("كلمة المرور مطلوبة"),
});

/**
 * رسالة كل حالة دخول. القاعدة: مبنقولش «البريد غير مسجل» غير لما السيرفر يقولها
 * بنفسه. انقطاع النت أو فشل التحقق الأمني مالهمش علاقة بالحساب، ولازم رسالتهم
 * تكون واضحة عشان الواحد ميدورش في المكان الغلط.
 */
function describeAuthError(message: string): { field: "email" | "password" | null; text: string } {
  const m = (message || "").toLowerCase();
  if (m.includes("invalid login credentials") || m.includes("invalid_grant")) {
    return { field: "password", text: "كلمة المرور أو البريد الإلكتروني غير صحيح." };
  }
  if (m.includes("email not confirmed")) {
    return { field: "email", text: "لازم تأكد بريدك الإلكتروني الأول من الرسالة اللي بعتناها." };
  }
  if (m.includes("captcha") || m.includes("turnstile")) {
    return { field: null, text: "التحقق الأمني مكتملش. جرّب تاني بعد لحظة." };
  }
  if (
    m.includes("network") ||
    m.includes("failed to fetch") ||
    m.includes("timeout") ||
    m.includes("connection") ||
    m.includes("offline")
  ) {
    return { field: null, text: "مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني." };
  }
  if (m.includes("user not found") || m.includes("no user found")) {
    return { field: "email", text: "هذا البريد الإلكتروني غير مسجل." };
  }
  return { field: null, text: "تعذر تسجيل الدخول، حاول تاني." };
}

export default function AuthScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  // نفس السبب: التوكن بيتستهلك مرة واحدة، فبنجدّده بعد أي فشل.
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const resetCaptcha = () => {
    setCaptchaToken(null);
    setCaptchaResetKey((key) => key + 1);
  };
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [captchaFailed, setCaptchaFailed] = useState(false);

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema: LoginSchema,
    onSubmit: async (values, { setFieldError }) => {
      setSubmitError(null);
      const { error } = await signInWithEmail(values.email, values.password, captchaToken);
      if (error) {
        resetCaptcha();
        setCaptchaFailed(error.message.toLowerCase().includes("captcha"));
        const mapped = describeAuthError(error.message);
        if (mapped.field) setFieldError(mapped.field, mapped.text);
        else setSubmitError(mapped.text);
      }
      // Success needs nothing here: onAuthStateChange picks the session up.
    },
  });

  const handleGoogleSignIn = async () => {
    await signInWithGoogle();
  };

  return (
    <AuthScaffold
      title="تسجيل الدخول"
      subtitle="أكمل من حيث توقفت"
      footer="الدخول بحسابك يحفظ فرقك وأكوادك وحساباتك المعروضة"
    >
      <AuthField
        first
        label="البريد الإلكتروني"
        placeholder="name@example.com"
        keyboardType="email-address"
        value={formik.values.email}
        onChangeText={formik.handleChange("email")}
        onBlur={formik.handleBlur("email")}
        error={formik.touched.email ? (formik.errors.email ?? null) : null}
      />
      <AuthField
        label="كلمة المرور"
        placeholder="••••••••"
        secure
        value={formik.values.password}
        onChangeText={formik.handleChange("password")}
        onBlur={formik.handleBlur("password")}
        error={formik.touched.password ? (formik.errors.password ?? null) : null}
      />

      <TouchableOpacity
        style={styles.forgot}
        onPress={() => navigation.navigate("ForgotPassword")}
        accessibilityRole="button"
      >
        <Text style={styles.forgotText}>نسيت كلمة المرور؟</Text>
      </TouchableOpacity>

      <TurnstileWidget
        themeMode={isDarkTheme(theme) ? "dark" : "light"}
        onToken={setCaptchaToken}
        resetKey={captchaResetKey}
      />

      {captchaFailed ? (
        <TouchableOpacity
          style={styles.captchaRetry}
          onPress={() => setCaptchaFailed(false)}
          accessibilityRole="button"
          accessibilityLabel="إعادة المحاولة"
        >
          <Text style={styles.captchaRetryText}>إعادة المحاولة</Text>
        </TouchableOpacity>
      ) : null}

      {submitError ? <Text style={styles.formError}>{submitError}</Text> : null}

      <AuthPrimaryButton
        label="تسجيل الدخول"
        loading={formik.isSubmitting}
        onPress={() => formik.handleSubmit()}
        style={styles.primary}
      />

      <View style={styles.switchLine}>
        <Text style={styles.switchQuestion}>ليس لديك حساب؟</Text>
        <TouchableOpacity onPress={() => navigation.navigate("SignUp")} accessibilityRole="button">
          <Text style={styles.switchAction}>أنشئ حسابًا</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.google}
        onPress={() => void handleGoogleSignIn()}
        accessibilityRole="button"
      >
        <Ionicons name="logo-google" size={16} color={theme.textMuted} />
        <Text style={styles.googleText}>أو المتابعة باستخدام جوجل</Text>
      </TouchableOpacity>
    </AuthScaffold>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    captchaRetry: {
      alignSelf: "flex-end",
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginTop: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.goldBorder,
    },
    captchaRetryText: {
      fontSize: 13,
      fontWeight: "700",
      color: theme.primary,
      writingDirection: "rtl",
    },
    formError: {
      marginBottom: 10,
      fontSize: 13,
      color: theme.error,
      textAlign: "center",
      writingDirection: "rtl",
    },
    forgot: { marginTop: 10, alignSelf: "flex-end" },
    forgotText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      lineHeight: 20,
      color: theme.primary,
    },
    primary: { marginTop: 22 },
    switchLine: {
      marginTop: 18,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    switchQuestion: {
      fontFamily: APP_FONT.medium,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.sectionSubtitle,
    },
    switchAction: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.primary,
    },
    google: {
      marginTop: 16,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 6,
    },
    googleText: {
      fontFamily: APP_FONT.medium,
      fontSize: 12,
      lineHeight: 20,
      color: theme.textMuted,
    },
  });
