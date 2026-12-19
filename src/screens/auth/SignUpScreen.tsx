// src/screens/auth/SignUpScreen.tsx
//
// Email and password sign-up, styled to the approved signup mockup: the same
// hex mark and field treatment as the login screen, a confirm field whose
// mismatch shows inline, the note about the username, and the terms line.

import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useDispatch } from "react-redux";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { signUpWithEmail } from "../../services/authService";
import TurnstileWidget from "../../components/shared/TurnstileWidget";
import { isDarkTheme } from "../../theme/theme";
import { AppDispatch } from "../../store/store";
import { setSession } from "../../store/slices/authSlice";
import AuthScaffold, { AuthPrimaryButton } from "../../components/auth/AuthScaffold";
import AuthField from "../../components/auth/AuthField";

const SignUpSchema = Yup.object().shape({
  email: Yup.string().email("صيغة بريد إلكتروني غير صالحة").required("البريد الإلكتروني مطلوب"),
  password: Yup.string()
    .min(8, "يجب أن تكون كلمة المرور 8 أحرف على الأقل")
    .matches(/[a-z]/, "يجب أن تحتوي على حرف صغير واحد على الأقل")
    .matches(/[A-Z]/, "يجب أن تحتوي على حرف كبير واحد على الأقل")
    .matches(/[0-9]/, "يجب أن تحتوي على رقم واحد على الأقل")
    .required("كلمة المرور مطلوبة"),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "كلمتا المرور غير متطابقتين")
    .required("تأكيد كلمة المرور مطلوب"),
});

export default function SignUpScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  // توكن Turnstile بيتستهلك مرة واحدة: أي إرسال فاشل لازم يولّد ويدجت جديد،
  // وإلا كل محاولة بعد كده بترجع captcha_failed.
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const resetCaptcha = () => {
    setCaptchaToken(null);
    setCaptchaResetKey((key) => key + 1);
  };

  const formik = useFormik({
    initialValues: { email: "", password: "", confirmPassword: "" },
    validationSchema: SignUpSchema,
    onSubmit: async (values, { setFieldError }) => {
      const { data, error } = await signUpWithEmail(values.email, values.password, captchaToken);
      if (error) {
        resetCaptcha();
        setCaptchaFailed(error.message.toLowerCase().includes("captcha"));
        if (error.message.includes("User already registered")) {
          setFieldError("email", "هذا البريد مسجل بالفعل.");
        } else {
          Toast.show({ type: "error", text1: "خطأ", text2: error.message });
        }
      } else if (data.session) {
        dispatch(setSession(data.session));
      } else {
        // تأكيد البريد متفعّل على سوبابيز: الحساب بيتفعّل من اللينك اللي في البريد
        Toast.show({
          type: "success",
          text1: "بعتنا لينك تأكيد على بريدك",
          text2: "فعّل حسابك من اللينك وبعدها سجّل الدخول.",
        });
        navigation.navigate("Auth");
      }
    },
  });

  return (
    <AuthScaffold title="إنشاء حساب" subtitle="دقيقة واحدة وتكون جاهزًا">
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
        hint="8 أحرف على الأقل، بحرف كبير وصغير ورقم"
        value={formik.values.password}
        onChangeText={formik.handleChange("password")}
        onBlur={formik.handleBlur("password")}
        error={formik.touched.password ? (formik.errors.password ?? null) : null}
      />
      <AuthField
        label="تأكيد كلمة المرور"
        placeholder="••••••••"
        secure
        value={formik.values.confirmPassword}
        onChangeText={formik.handleChange("confirmPassword")}
        onBlur={formik.handleBlur("confirmPassword")}
        error={formik.touched.confirmPassword ? (formik.errors.confirmPassword ?? null) : null}
      />

      <View style={styles.note}>
        <Ionicons
          name="information-circle-outline"
          size={15}
          color={theme.primary}
          style={styles.noteIcon}
        />
        <Text style={styles.noteText}>
          اسم المستخدم بيتكوّن من أول جزء من بريدك، وتقدر تغيّره بعدين من البروفايل.
        </Text>
      </View>

      <TurnstileWidget
        themeMode={isDarkTheme(theme) ? "dark" : "light"}
        onToken={setCaptchaToken}
        resetKey={captchaResetKey}
      />

      {captchaFailed ? (
        <Text style={styles.captchaRetryText} onPress={() => setCaptchaFailed(false)}>
          إعادة المحاولة
        </Text>
      ) : null}

      <AuthPrimaryButton
        label="إنشاء حساب"
        loading={formik.isSubmitting}
        onPress={() => formik.handleSubmit()}
        style={styles.primary}
      />

      <Text style={styles.terms}>
        بالمتابعة أنت توافق على{" "}
        <Text style={styles.termsLink} onPress={() => navigation.navigate("TermsOfService")}>
          الشروط والأحكام
        </Text>{" "}
        و
        <Text style={styles.termsLink} onPress={() => navigation.navigate("PrivacyPolicy")}>
          سياسة الخصوصية
        </Text>
      </Text>

      <View style={styles.switchLine}>
        <Text style={styles.switchQuestion}>لديك حساب؟</Text>
        <TouchableOpacity onPress={() => navigation.navigate("Auth")} accessibilityRole="button">
          <Text style={styles.switchAction}>تسجيل الدخول</Text>
        </TouchableOpacity>
      </View>
    </AuthScaffold>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    note: {
      marginTop: 14,
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 7,
      paddingVertical: 10,
      paddingHorizontal: 11,
      borderRadius: 12,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.goldHairline,
    },
    noteIcon: { marginTop: 2 },
    noteText: {
      flex: 1,
      fontFamily: APP_FONT.medium,
      fontSize: 11.5,
      lineHeight: 19,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
    },
    primary: { marginTop: 16 },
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
    terms: {
      marginTop: 12,
      textAlign: "center",
      fontFamily: APP_FONT.medium,
      fontSize: 10.5,
      lineHeight: 18,
      color: theme.textMuted,
    },
    termsLink: { fontFamily: APP_FONT.bold, color: theme.primary },
    switchLine: {
      marginTop: 14,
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
  });
