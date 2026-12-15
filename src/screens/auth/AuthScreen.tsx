import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { signInWithGoogle, signInWithEmail } from "../../services/authService";
import AppLoader from "../../components/shared/AppLoader";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Ionicons } from "@expo/vector-icons";
import AuthBackButton from "../../components/auth/AuthBackButton";

// 1. تعريف قواعد التحقق لتسجيل الدخول
const LoginSchema = Yup.object().shape({
  email: Yup.string()
    .email("صيغة بريد إلكتروني غير صالحة")
    .required("البريد الإلكتروني مطلوب"),
  password: Yup.string().required("كلمة المرور مطلوبة"),
});

export default function AuthScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const [googleLoading, setGoogleLoading] = useState(false);

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema: LoginSchema,
    onSubmit: async (values, { setFieldError }) => {
      const { data, error } = await signInWithEmail(
        values.email,
        values.password,
      );
      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          setFieldError(
            "password",
            "كلمة المرور أو البريد الإلكتروني غير صحيح.",
          );
        } else {
          setFieldError("email", "هذا البريد الإلكتروني غير مسجل.");
        }
      }
      // لا نحتاج لعمل أي شيء عند النجاح، لأن onAuthStateChange سيقوم بالمهمة
    },
  });

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    await signInWithGoogle();
    setGoogleLoading(false);
  };

  return (
    <ScreenContainer withImage>
      <AuthBackButton />
      <View style={styles.container}>
        <View style={styles.headerContainer}>
          <Image
            source={require("../../assets/images/MobaLogo.png")}
            style={styles.logo}
          />
          <Text style={styles.title}>مرحباً بعودتك!</Text>
        </View>

        {/* --- فورم تسجيل الدخول --- */}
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
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>تسجيل الدخول</Text>
          )}
        </TouchableOpacity>

        {/* --- الفاصل --- */}
        <View style={styles.separatorContainer}>
          <View style={styles.separatorLine} />
          <Text style={styles.separatorText}>أو</Text>
          <View style={styles.separatorLine} />
        </View>

        {/* --- الأزرار الاجتماعية --- */}
        <TouchableOpacity
          style={styles.socialButton}
          onPress={handleGoogleSignIn}
          disabled={googleLoading}
        >
          <Ionicons name="logo-google" size={24} color={theme.textPrimary} />
          <Text style={styles.socialButtonText}>المتابعة باستخدام جوجل</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("SignUp")}>
          <Text style={styles.linkText}>ليس لديك حساب؟ إنشاء حساب جديد</Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "flex-start",
      padding: 20,
      paddingTop: 36,
    },
    headerContainer: {
      alignItems: "center",
      marginBottom: 18,
    },
    logo: {
      width: 130,
      height: 130,
      borderRadius: 24,
      marginBottom: 10,
    },
    title: {
      ...TYPOGRAPHY.h2,
      color: theme.textPrimary,
    },
    input: {
      width: "100%",
      height: 46,
      backgroundColor: theme.surface,
      borderRadius: 4,
      paddingHorizontal: 15,
      color: theme.textPrimary,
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
      height: 46,
      backgroundColor: theme.primary,
      borderRadius: 4,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 10,
    },
    buttonText: {
      ...TYPOGRAPHY.body,
      color: theme.onPrimary,
      fontFamily: APP_FONT.bold,
    },
    separatorContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginVertical: 20,
    },
    separatorLine: { flex: 1, height: 1, backgroundColor: theme.separator },
    separatorText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      marginHorizontal: 10,
    },
    socialButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      height: 46,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    socialButtonText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      marginRight: 10,
    },
    linkText: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 20,
    },
  });
