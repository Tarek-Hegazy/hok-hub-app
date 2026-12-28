// src/screens/auth/ResetPasswordScreen.tsx
//
// الشاشة اللي بتظهر بعد ما المستخدم يفتح لينك الاستعادة: كلمة مرور جديدة
// (8 حروف على الأقل) وتأكيدها، وبعدها updateUser. الحساب بيفضل داخل.

import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { updatePassword } from "../../services/authService";
import AuthScaffold, { AuthPrimaryButton } from "../../components/auth/AuthScaffold";
import AuthField from "../../components/auth/AuthField";

export default function ResetPasswordScreen({ onDone }: { onDone: () => void }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const handleSave = async () => {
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
    if (updateError) {
      setError("تعذّر حفظ كلمة المرور. قد يكون الرابط منتهيًا، اطلب رابطًا جديدًا.");
      setBusy(false);
      return;
    }
    setDone(true);
    setBusy(false);
  };

  if (done) {
    return (
      <AuthScaffold
        title="تم تغيير كلمة المرور"
        subtitle="تقدر تكمل في التطبيق بكلمة المرور الجديدة"
        footer="إذا لم تكن أنت من طلب هذا التغيير، فتواصل معنا فورًا"
      >
        <View style={styles.doneBox}>
          <Ionicons name="checkmark-circle" size={44} color={theme.primary} />
          <Text style={styles.doneText}>كلمة المرور اتحدثت بنجاح.</Text>
        </View>
        <AuthPrimaryButton
          label="كمّل للتطبيق"
          loading={false}
          onPress={onDone}
          style={styles.primary}
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="كلمة مرور جديدة"
      subtitle="اختار كلمة مرور قوية لحسابك"
      footer="8 حروف على الأقل، ويُفضّل حروف كبيرة وصغيرة وأرقام"
    >
      <AuthField
        first
        label="كلمة المرور الجديدة"
        placeholder="••••••••"
        secure
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          if (error) setError(null);
        }}
        error={error}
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
      />
      <AuthPrimaryButton
        label="حفظ كلمة المرور"
        loading={busy}
        onPress={() => void handleSave()}
        style={styles.primary}
      />
      <TouchableOpacity
        style={styles.secondary}
        onPress={() => navigation.navigate("Auth")}
        accessibilityRole="button"
      >
        <Text style={styles.secondaryText}>رجوع لتسجيل الدخول</Text>
      </TouchableOpacity>
    </AuthScaffold>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    primary: { marginTop: 20 },
    doneBox: { alignItems: "center", gap: 10, paddingVertical: 18 },
    doneText: {
      fontFamily: APP_FONT.medium,
      fontSize: 13,
      color: theme.textSecondary,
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
