// src/screens/auth/ChangePasswordScreen.tsx
//
// تغيير كلمة المرور لمستخدم مسجل وداخل بالفعل. قبل أي تغيير بنتحقق من كلمة
// المرور الحالية بـ signInWithPassword — عشان حد سايب جهازه مفتوح مايقدرش
// يغيّر الباسورد من غير ما يعرف القديمة.
// شاشة «نسيت كلمة المرور» مسار منفصل ومالهاش علاقة بالشاشة دي.

import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../../components/shared/ScreenContainer";
import NoInternetState from "../../components/shared/NoInternetState";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { RootState } from "../../store/store";
import { AppNavigationProp } from "../../navigation/types";
import {
  getCurrentAuthProvider,
  updatePassword,
  verifyCurrentPassword,
} from "../../services/authService";
import AuthScaffold, { AuthPrimaryButton } from "../../components/auth/AuthScaffold";
import AuthField from "../../components/auth/AuthField";

export default function ChangePasswordScreen() {
  const { theme } = useTheme();
  const isConnected = useNetworkStatus();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const email = useSelector((state: RootState) => state.auth.session?.user.email ?? "");

  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [provider, setProvider] = useState<string | null>(null);

  useEffect(() => {
    getCurrentAuthProvider()
      .then(setProvider)
      .catch(() => setProvider(null));
  }, []);

  const isPasswordAccount = provider === null || provider === "email";

  const handleSave = async () => {
    if (busy) return;
    if (!email) {
      setError("محتاج تكون مسجل دخول عشان تغيّر كلمة المرور.");
      return;
    }
    if (!current) {
      setError("اكتب كلمة المرور الحالية.");
      return;
    }
    if (password.length < 8) {
      setError("كلمة المرور الجديدة لازم تكون 8 حروف على الأقل.");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور الجديدتان غير متطابقتين.");
      return;
    }
    if (password === current) {
      setError("كلمة المرور الجديدة لازم تكون مختلفة عن الحالية.");
      return;
    }

    setBusy(true);
    setError(null);

    const { error: verifyError } = await verifyCurrentPassword(email, current);
    if (verifyError) {
      setBusy(false);
      setError("كلمة المرور الحالية غير صحيحة.");
      return;
    }

    const { error: updateError } = await updatePassword(password);
    setBusy(false);
    if (updateError) {
      setError("تعذّر حفظ كلمة المرور الجديدة. جرّب تاني.");
      return;
    }
    setDone(true);
  };

  if (done) {
    if (isConnected === false) {
      return (
        <ScreenContainer>
          <NoInternetState />
        </ScreenContainer>
      );
    }

    return (
      <AuthScaffold
        title="تم تغيير كلمة المرور"
        subtitle="استخدم كلمة المرور الجديدة في الدخول الجاي"
        footer="لو مش إنت اللي طلبت التغيير، تواصل معنا فورًا"
      >
        <View style={styles.doneBox}>
          <Ionicons name="checkmark-circle" size={44} color={theme.primary} />
          <Text style={styles.doneText}>كلمة المرور اتحدّثت بنجاح.</Text>
        </View>
        <AuthPrimaryButton
          label="رجوع للحساب"
          loading={false}
          onPress={() => navigation.goBack()}
          style={styles.primary}
        />
      </AuthScaffold>
    );
  }

  if (!isPasswordAccount) {
    return (
      <AuthScaffold
        title="تغيير كلمة المرور"
        subtitle="حسابك داخل بجوجل"
        footer="الحسابات اللي بتدخل بجوجل مالهاش كلمة مرور تتغير من هنا"
      >
        <View style={styles.doneBox}>
          <Ionicons name="logo-google" size={40} color={theme.primary} />
          <Text style={styles.doneText}>
            حسابك مسجل بجوجل، فمفيش كلمة مرور تتغير. سجّل دخولك بزرار جوجل.
          </Text>
        </View>
        <AuthPrimaryButton
          label="رجوع للحساب"
          loading={false}
          onPress={() => navigation.goBack()}
          style={styles.primary}
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="تغيير كلمة المرور"
      subtitle="أكّد كلمة المرور الحالية الأول"
      footer="8 حروف على الأقل، ويُفضّل حروف كبيرة وصغيرة وأرقام"
    >
      <AuthField
        first
        label="كلمة المرور الحالية"
        placeholder="••••••••"
        secure
        value={current}
        onChangeText={(value) => {
          setCurrent(value);
          if (error) setError(null);
        }}
        error={error}
      />
      <AuthField
        label="كلمة المرور الجديدة"
        placeholder="••••••••"
        secure
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          if (error) setError(null);
        }}
      />
      <AuthField
        label="تأكيد كلمة المرور الجديدة"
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
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
      >
        <Text style={styles.secondaryText}>إلغاء</Text>
      </TouchableOpacity>
    </AuthScaffold>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    primary: { marginTop: 20 },
    doneBox: { alignItems: "center", gap: 10, paddingVertical: 18 },
    doneText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 14,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "center",
    },
    secondary: { marginTop: 14, alignItems: "center", minHeight: 36, justifyContent: "center" },
    secondaryText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      color: theme.textMuted,
    },
  });
