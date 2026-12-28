// src/screens/auth/RecoveryCodeScreen.tsx
//
// استعادة كلمة المرور بكود من 6 أرقام بدل لينك: المستخدم بيكتب الكود اللي وصله
// على البريد، بنتحقق منه بـ verifyOtp(type: recovery)، وبعدها بيكتب كلمة المرور
// الجديدة وتأكيدها بنفس قواعد شاشة التسجيل.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Platform,
  TextStyle,
} from "react-native";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { sendRecoveryCode, updatePassword, verifyRecoveryCode } from "../../services/authService";
import type { RootStackParamList } from "../../navigation/types";
import AuthScaffold, { AuthPrimaryButton } from "../../components/auth/AuthScaffold";
import AuthField from "../../components/auth/AuthField";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

export default function RecoveryCodeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const route = useRoute<RouteProp<RootStackParamList, "RecoveryCode">>();
  const email: string = route.params?.email ?? "";

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"code" | "password" | "done">("code");
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const inputs = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setInterval(() => setSeconds((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [seconds]);

  useEffect(() => {
    const timer = setTimeout(() => inputs.current[0]?.focus(), 350);
    return () => clearTimeout(timer);
  }, []);

  const code = digits.join("");

  const applyFullCode = (raw: string) => {
    const clean = raw.replace(/\D/g, "").slice(0, CODE_LENGTH);
    if (!clean) return;
    const next = Array(CODE_LENGTH).fill("");
    clean.split("").forEach((char, i) => (next[i] = char));
    setDigits(next);
    setError(null);
    inputs.current[Math.min(clean.length, CODE_LENGTH) - 1]?.focus();
  };

  // على الويب اللصق بييجي كحدث paste على الـ input نفسه، وبنستقبله هنا عشان
  // الكود الكامل يتوزع على الخانات مرة واحدة.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handler = (event: ClipboardEvent) => {
      const text = String(event.clipboardData?.getData("text") ?? "").replace(/\D/g, "");
      if (text.length > 1) {
        event.preventDefault();
        applyFullCode(text);
      }
    };
    const nodes = inputs.current.filter(Boolean) as unknown as HTMLInputElement[];
    nodes.forEach((node) => node?.addEventListener?.("paste", handler));
    return () => nodes.forEach((node) => node?.removeEventListener?.("paste", handler));
  }, [phase]);

  const setDigit = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => prev.map((item, i) => (i === index ? "" : item)));
      return;
    }
    // كود كامل اتلصق مرة واحدة: بيتوزع على الخانات، والخانة اللي استلمت اللصق
    // بتتفضى من القيمة القديمة عشان ما تسبش الكود كله في خانة واحدة.
    if (clean.length > 1) {
      const next = Array(CODE_LENGTH).fill("");
      clean
        .slice(0, CODE_LENGTH)
        .split("")
        .forEach((char, i) => (next[i] = char));
      setDigits(next);
      if (error) setError(null);
      const last = Math.min(clean.length, CODE_LENGTH) - 1;
      inputs.current[index]?.blur?.();
      setTimeout(() => inputs.current[last]?.focus(), 0);
      return;
    }
    setDigits((prev) => prev.map((item, i) => (i === index ? clean : item)));
    if (error) setError(null);
    if (index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const onKeyPress = (index: number, key: string) => {
    if (key === "Backspace" && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const verify = async () => {
    if (busy) return;
    if (code.length !== CODE_LENGTH) {
      setError("اكتب الكود كامل (6 أرقام).");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: verifyError } = await verifyRecoveryCode(email, code);
    setBusy(false);
    if (verifyError) {
      const message = String(verifyError.message ?? "");
      if (/expired/i.test(message)) setError("الكود انتهت صلاحيته. اطلب كود جديد.");
      else if (/rate|too many|security/i.test(message))
        setError("محاولات كثيرة. انتظر قليلًا وحاول مرة أخرى.");
      else setError("الكود غير صحيح. راجع الأرقام وحاول مرة أخرى.");
      return;
    }
    setPhase("password");
  };

  const resend = async () => {
    if (seconds > 0 || busy) return;
    setBusy(true);
    const { error: sendError } = await sendRecoveryCode(email);
    setBusy(false);
    if (sendError) {
      setError("تعذّر إرسال كود جديد. حاول بعد قليل.");
      return;
    }
    setDigits(Array(CODE_LENGTH).fill(""));
    setError(null);
    setSeconds(RESEND_SECONDS);
    inputs.current[0]?.focus();
  };

  const savePassword = async () => {
    if (busy) return;
    if (password.length < 8) {
      setError("كلمة المرور لازم تكون 8 حروف على الأقل.");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: updateError } = await updatePassword(password);
    setBusy(false);
    if (updateError) {
      setError("تعذّر حفظ كلمة المرور. الكود ممكن يكون انتهى، اطلب كود جديد.");
      return;
    }
    setPhase("done");
  };

  if (phase === "done") {
    return (
      <AuthScaffold
        title="تم تغيير كلمة المرور"
        subtitle="تقدر تدخل بكلمة المرور الجديدة"
        footer="إذا لم تكن أنت من طلب هذا التغيير، فتواصل معنا فورًا"
      >
        <View style={styles.doneBox}>
          <Ionicons name="checkmark-circle" size={44} color={theme.primary} />
          <Text style={styles.doneText}>كلمة المرور اتحدثت بنجاح.</Text>
        </View>
        <AuthPrimaryButton
          label="الدخول"
          loading={false}
          onPress={() => navigation.navigate("Auth")}
          style={styles.primary}
        />
      </AuthScaffold>
    );
  }

  if (phase === "password") {
    return (
      <AuthScaffold
        title="كلمة مرور جديدة"
        subtitle="اكتب كلمة المرور الجديدة وأكدها"
        footer="8 حروف على الأقل"
      >
        <AuthField
          first
          label="كلمة المرور"
          placeholder="••••••••"
          secure
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (error) setError(null);
          }}
        />
        <AuthField
          label="تأكيد كلمة المرور"
          placeholder="••••••••"
          secure
          value={confirm}
          onChangeText={(value) => {
            setConfirm(value);
            if (error) setError(null);
          }}
          error={error}
        />
        <AuthPrimaryButton
          label="حفظ كلمة المرور"
          loading={busy}
          onPress={() => void savePassword()}
          style={styles.primary}
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="اكتب الكود"
      subtitle={`بعتنا كود من 6 أرقام على ${email || "بريدك"}`}
      footer="لو الكود ما وصلش، بص في مجلد الرسائل غير المرغوب فيها"
    >
      <View style={styles.codeRow}>
        {digits.map((digit, index) => (
          <TextInput
            key={index}
            ref={(node) => {
              inputs.current[index] = node;
            }}
            value={digit}
            onChangeText={(value) => setDigit(index, value)}
            onKeyPress={(event) => onKeyPress(index, event.nativeEvent.key)}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={CODE_LENGTH}
            textAlign="center"
            style={[
              styles.codeBox,
              Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null,
              digit ? styles.codeBoxFilled : null,
            ]}
            accessibilityLabel={`رقم ${index + 1} من الكود`}
            autoFocus={index === 0 && Platform.OS !== "web"}
          />
        ))}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <AuthPrimaryButton
        label="تحقق"
        loading={busy}
        onPress={() => void verify()}
        style={styles.primary}
      />
      <TouchableOpacity
        style={styles.resend}
        onPress={() => void resend()}
        accessibilityRole="button"
      >
        <Text style={[styles.resendText, seconds > 0 ? styles.resendMuted : null]}>
          {seconds > 0 ? `إعادة إرسال الكود بعد ${seconds} ثانية` : "إعادة إرسال الكود"}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.secondary}
        onPress={() => navigation.navigate("ForgotPassword")}
        accessibilityRole="button"
      >
        <Text style={styles.secondaryText}>بريد تاني؟ اكتبه من جديد</Text>
      </TouchableOpacity>
    </AuthScaffold>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    primary: { marginTop: 20 },
    // الكود بيتقرأ من الشمال لليمين زي أي كود تحقق، حتى في واجهة عربي.
    codeRow: {
      flexDirection: "row-reverse",
      direction: "ltr",
      gap: 8,
      justifyContent: "center",
      alignItems: "center",
      alignSelf: "stretch",
      marginTop: 8,
    },
    codeBox: {
      width: 46,
      height: 54,
      lineHeight: 54,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
      fontSize: 22,
      textAlign: "center",
      textAlignVertical: "center",
      paddingTop: 0,
      paddingBottom: 0,
      paddingHorizontal: 0,
      includeFontPadding: false,
      writingDirection: "ltr",
    },
    codeBoxFilled: { borderColor: theme.primary },
    error: {
      marginTop: 10,
      fontFamily: APP_FONT.medium,
      fontSize: 12,
      lineHeight: 18,
      color: theme.error,
      textAlign: "center",
    },
    resend: { marginTop: 14, minHeight: 36, alignItems: "center", justifyContent: "center" },
    resendText: { fontFamily: APP_FONT.medium, fontSize: 12.5, color: theme.primary },
    resendMuted: { color: theme.textMuted },
    secondary: { marginTop: 6, minHeight: 36, alignItems: "center", justifyContent: "center" },
    secondaryText: { fontFamily: APP_FONT.medium, fontSize: 12, color: theme.primary },
    doneBox: { alignItems: "center", gap: 12, paddingVertical: 10 },
    doneText: {
      fontFamily: APP_FONT.medium,
      fontSize: 13,
      lineHeight: 21,
      color: theme.textSecondary,
      textAlign: "center",
    },
  });
