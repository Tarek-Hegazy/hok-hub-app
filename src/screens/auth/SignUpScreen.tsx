import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../../navigation/types";
import { signUpWithEmail } from "../../services/authService";
import { useFormik } from "formik";
import * as Yup from "yup";
import Toast from "react-native-toast-message";
import { useDispatch } from "react-redux"; // 1. استيراد useDispatch
import { AppDispatch } from "../../store/store"; // 1. استيراد AppDispatch
import { setSession } from "../../store/slices/authSlice"; // 1. استيراد setSession
import AuthBackButton from "../../components/auth/AuthBackButton";

const SignUpSchema = Yup.object().shape({
  email: Yup.string()
    .email("صيغة بريد إلكتروني غير صالحة")
    .required("البريد الإلكتروني مطلوب"),
  password: Yup.string()
    .min(8, "يجب أن تكون كلمة المرور 8 أحرف على الأقل")
    .matches(/[a-z]/, "يجب أن تحتوي على حرف صغير واحد على الأقل")
    .matches(/[A-Z]/, "يجب أن تحتوي على حرف كبير واحد على الأقل")
    .matches(/[0-9]/, "يجب أن تحتوي على رقم واحد على الأقل")
    .required("كلمة المرور مطلوبة"),
});

export default function SignUpScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>(); // 2. تعريف dispatch

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema: SignUpSchema,
    // onSubmit: async (values, { setFieldError }) => {
    //   const { data, error } = await signUpWithEmail(
    //     values.email,
    //     values.password
    //   );

    //   if (error) {
    //     if (error.message.includes("User already registered")) {
    //       setFieldError("email", "هذا البريد مسجل بالفعل.");
    //     } else {
    //       Toast.show({ type: "error", text1: "خطأ", text2: error.message });
    //     }
    //   } else if (data.session) {
    //     // --- 3. التعديل الجوهري هنا ---
    //     // عند النجاح، نقوم بتحديث الـ session يدويًا وفورًا
    //     dispatch(setSession(data.session));
    //   }
    // },
    onSubmit: async (values, { setFieldError }) => {
      console.log("🔹 تم الضغط على زر إنشاء حساب");

      const { data, error } = await signUpWithEmail(
        values.email,
        values.password,
      );

      console.log("📦 نتيجة Supabase:", { data, error });

      if (error) {
        console.log("❌ حدث خطأ أثناء التسجيل:", error.message);

        if (error.message.includes("User already registered")) {
          setFieldError("email", "هذا البريد مسجل بالفعل.");
        } else {
          Toast.show({ type: "error", text1: "خطأ", text2: error.message });
        }
      } else if (data.session) {
        console.log("✅ تم إنشاء الحساب بنجاح!");
        console.log("🆔 معرف المستخدم:", data.user?.id);
        console.log("📧 البريد الإلكتروني:", data.user?.email);

        // تحديث الـsession
        dispatch(setSession(data.session));
        // 👇 التوجيه الإجباري إلى شاشة الأسئلة (Onboarding)
        // setTimeout(() => {
        //   navigation.replace("Onboarding", { screen: "Username" });
        // }, 500);
      } else {
        console.log(
          "⚠️ تم إنشاء المستخدم بدون جلسة (session) — قد يتطلب تأكيد بريد إلكتروني.",
        );
      }
    },
  });

  return (
    <ScreenContainer>
      <AuthBackButton />
      <View style={styles.container}>
        <Text style={styles.title}>إنشاء حساب جديد</Text>

        <TextInput
          style={[
            styles.input,
            formik.touched.email && formik.errors.email && styles.errorInput,
          ]}
          placeholder="البريد الإلكتروني"
          placeholderTextColor={theme.textSecondary}
          value={formik.values.email}
          onChangeText={formik.handleChange("email")}
          onBlur={formik.handleBlur("email")}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        {formik.touched.email && formik.errors.email && (
          <Text style={styles.errorText}>{formik.errors.email}</Text>
        )}

        <TextInput
          style={[
            styles.input,
            formik.touched.password &&
              formik.errors.password &&
              styles.errorInput,
          ]}
          placeholder="كلمة المرور"
          placeholderTextColor={theme.textSecondary}
          value={formik.values.password}
          onChangeText={formik.handleChange("password")}
          onBlur={formik.handleBlur("password")}
          secureTextEntry
        />
        {formik.touched.password && formik.errors.password && (
          <Text style={styles.errorText}>{formik.errors.password}</Text>
        )}

        <TouchableOpacity
          style={styles.button}
          onPress={() => formik.handleSubmit()}
          disabled={formik.isSubmitting}
        >
          {formik.isSubmitting ? (
            <ActivityIndicator color={theme.navbar} />
          ) : (
            <Text style={styles.buttonText}>إنشاء حساب</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate("Auth")}>
          <Text style={styles.linkText}>لديك حساب بالفعل؟ تسجيل الدخول</Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      padding: 20,
      backgroundColor: theme.background,
    },
    title: {
      ...TYPOGRAPHY.h1,
      color: theme.textPrimary,
      marginBottom: 30,
      textAlign: "center",
    },
    input: {
      width: "100%",
      height: 50,
      backgroundColor: theme.surface,
      borderRadius: 4,
      paddingHorizontal: 15,
      // color: theme.textPrimary,
      ...TYPOGRAPHY.body,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 5,
      textAlign: "right",
    },
    errorInput: { borderColor: theme.error },
    errorText: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      alignSelf: "flex-end",
      marginBottom: 10,
    },
    button: {
      width: "100%",
      height: 50,
      backgroundColor: theme.primary,
      borderRadius: 4,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 10,
    },
    buttonText: {
      ...TYPOGRAPHY.h3,
      color: theme.navbar,
      fontFamily: APP_FONT.bold,
    },
    linkText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 20,
    },
  });
