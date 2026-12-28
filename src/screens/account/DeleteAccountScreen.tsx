// src/screens/account/DeleteAccountScreen.tsx
//
// حذف الحساب نهائيًا. طارق 18 ديسمبر (173112349): التأكيد بكلمة السر بس
// للحسابات اللي بإيميل وباسورد — مش مطلوب منه يكتب الإيميل تاني لأنه مكتوب
// قدامه. والحسابات اللي بجوجل مالهاش باسورد عندنا، فتأكيدها إعادة تحقق بجوجل
// أو لينك تأكيد على الإيميل.
//
// الحذف نفسه بيحصل في Edge Function اسمها delete-account، وهي اللي بتاخد
// الـJWT وبتشيل بيانات المستخدم اللي صاحب التوكن بس (مفيش user id من العميل).

import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ScreenContainer from "../../components/shared/ScreenContainer";
import NoInternetState from "../../components/shared/NoInternetState";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import { RootState } from "../../store/store";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import {
  getCurrentAuthProvider,
  signInWithGoogle,
  signOut,
  verifyCurrentPassword,
} from "../../services/authService";

const DELETED_ITEMS = [
  "بيانات حسابك: الإيميل، الاسم، الصورة، ونبذة الحساب",
  "الصور التي رفعتها (الحساب، الفرق، العروض)",
  "رسايلك في الفرق",
  "عروض الحسابات التي نشرتها",
  "تصويتاتك وتقييماتك",
];

const KEPT_ITEMS = [
  "رسائل أشخاص آخرين ردّوا على كلامك: رسالتك تُحذف، وسياق المحادثة عندهم يبقى",
  "البلاغات التي قُدّمت عليك تبقى مجهولة للمراجعة",
];

export default function DeleteAccountScreen() {
  const { theme } = useTheme();
  const isConnected = useNetworkStatus();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const session = useSelector((state: RootState) => state.auth.session);
  const user = session?.user;
  const [provider, setProvider] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"warn" | "confirm">("warn");

  React.useEffect(() => {
    getCurrentAuthProvider()
      .then(setProvider)
      .catch(() => setProvider("email"));
  }, []);

  const isOAuth = provider === "google";

  // رسايل الفنكشن بأكواد، وكل كود ليه معنى بالعربي. أي كود مش معروف بيظهر
  // نصه الأصلي بدل ما نقول «حصل خطأ» ونخلّي المستخدم تايه.
  const explain = (code: string, fallback: string): string => {
    switch (code) {
      case "invalid_token":
      case "missing_token":
        return "انتهت جلسة الدخول. سجّل الخروج ثم ادخل مرة أخرى وبعدها احذف الحساب.";
      case "admin_account_protected":
        return "لا يمكن حذف حساب المشرف من التطبيق. تواصل مع الدعم.";
      case "partial_delete":
        return "حُذف جزء من البيانات ولم يُحذف الباقي. لا تسجّل الدخول مرة أخرى وتواصل مع الدعم فورًا.";
      case "method_not_allowed":
        return "حصلت مشكلة في الاتصال. حاول مرة أخرى.";
      default:
        return fallback;
    }
  };

  const runDelete = async () => {
    setBusy(true);
    try {
      // التوكن بنبعته صريح من الجلسة الحالية، مش بنعتمد على الافتراضي:
      // الفنكشن بيعرّف المستخدم من التوكن ده وبس، فلو راح توكن الـanon
      // هيترجع invalid_token والمستخدم مش هيفهم ليه.
      const accessToken = session?.access_token;
      if (!accessToken) throw new Error("invalid_token");
      const { data, error } = await supabase.functions.invoke("delete-account", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (error) {
        // جسم الرد فيه {error: "code"} — بنقراه عشان نطلع رسالة مفهومة.
        let code = "";
        const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
        if (context?.json) {
          try {
            const body = (await context.json()) as { error?: string };
            code = body?.error ?? "";
          } catch {
            // الرد مش JSON (شبكة/بوابة) — بنكمل بالرسالة العامة
          }
        }
        throw new Error(
          explain(
            code,
            /not found|404|Failed to send/i.test(error.message ?? "")
              ? "خدمة الحذف غير متاحة حاليًا. راسل الدعم."
              : "تعذّر إكمال الحذف الآن. حاول مرة أخرى أو راسل الدعم.",
          ),
        );
      }
      const failed = (data as { failed?: string[] } | null)?.failed;
      if (failed && failed.length > 0) {
        throw new Error(explain("partial_delete", ""));
      }
      Toast.show({ type: "success", text1: "تم حذف الحساب", text2: "نورت، ربنا يكرمك." });
      await signOut().catch(() => undefined);
      navigation.reset({ index: 0, routes: [{ name: "Auth" }] });
    } catch (error) {
      const message = error instanceof Error ? error.message : "حصلت مشكلة، حاول مرة أخرى.";
      Toast.show({ type: "error", text1: "الحذف لم يكتمل", text2: message });
    } finally {
      setBusy(false);
    }
  };

  const confirmWithPassword = async () => {
    if (!user?.email) return;
    if (password.length < 6) {
      Toast.show({ type: "error", text1: "اكتب كلمة السر", text2: "كلمة السر مطلوبة للتأكيد." });
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyCurrentPassword(user.email, password);
      if (!ok) {
        Toast.show({ type: "error", text1: "كلمة السر غلط", text2: "حاول مرة أخرى." });
        return;
      }
      setBusy(false);
      await runDelete();
    } catch (error) {
      setBusy(false);
      Toast.show({
        type: "error",
        text1: "تعذّر التحقق",
        text2: error instanceof Error ? error.message : "حاول مرة أخرى.",
      });
    }
  };

  const confirmWithGoogle = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      setBusy(false);
      await runDelete();
    } catch (error) {
      setBusy(false);
      Toast.show({
        type: "error",
        text1: "تأكيد جوجل فشل",
        text2: error instanceof Error ? error.message : "حاول مرة أخرى.",
      });
    }
  };

  // حذف الحساب عملية سيرفر، فمن غير نت بنقولها صريحة.
  if (isConnected === false) {
    return (
      <ScreenContainer>
        <NoInternetState />
      </ScreenContainer>
    );
  }

  return (
    <View style={styles.container}>
      <CustomHeader title="حذف الحساب" subtitle="خطوة نهائية" canGoBack />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 40 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {step === "warn" ? (
          <>
            <View style={[styles.card, { borderColor: theme.error + "55" }]}>
              <View style={styles.cardHead}>
                <Ionicons name="warning-outline" size={18} color={theme.error} />
                <Text style={[styles.cardTitle, { color: theme.error }]}>الحذف نهائي</Text>
              </View>
              <Text style={styles.body}>
                مفيش رجوع بعد الحذف، ومش هتقدر تسجّل بنفس الإيميل وتلاقي بياناتك القديمة.
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>هيتمسح</Text>
              {DELETED_ITEMS.map((line) => (
                <View key={line} style={styles.line}>
                  <Ionicons name="remove-circle-outline" size={14} color={theme.error} />
                  <Text style={styles.lineText}>{line}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>بيفضل وليه</Text>
              {KEPT_ITEMS.map((line) => (
                <View key={line} style={styles.line}>
                  <Ionicons
                    name="information-circle-outline"
                    size={14}
                    color={theme.textSecondary}
                  />
                  <Text style={styles.lineText}>{line}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { borderColor: theme.error }]}
              onPress={() => setStep("confirm")}
              accessibilityRole="button"
              accessibilityLabel="متابعة لحذف الحساب"
            >
              <Text style={[styles.primaryText, { color: theme.error }]}>فهمت، كمّل</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ghostBtn}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="إلغاء"
            >
              <Text style={styles.ghostText}>إلغاء</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isOAuth ? "أكّد بحساب جوجل" : "أكّد بكلمة السر"}</Text>
              {isOAuth ? (
                <Text style={styles.body}>
                  حسابك مسجّل بجوجل وملهوش كلمة سر عندنا. دوس تحت واختار حسابك تاني — ده بيأكد إنك
                  صاحب الحساب قبل الحذف.
                </Text>
              ) : (
                <>
                  <Text style={styles.body}>الإيميل: {user?.email ?? "—"}</Text>
                  <View style={[styles.inputWrap, { borderColor: theme.goldHairline }]}>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="كلمة السر"
                      placeholderTextColor={theme.textMuted}
                      secureTextEntry={!showPassword}
                      style={[styles.input, { color: theme.textPrimary }]}
                      textAlign="right"
                      accessibilityLabel="كلمة السر"
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword((v) => !v)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={18}
                        color={theme.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { borderColor: theme.error, opacity: busy ? 0.6 : 1 }]}
              onPress={isOAuth ? confirmWithGoogle : confirmWithPassword}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="احذف الحساب نهائيًا"
            >
              {busy ? (
                <ActivityIndicator color={theme.error} />
              ) : (
                <Text style={[styles.primaryText, { color: theme.error }]}>احذف الحساب نهائيًا</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ghostBtn}
              onPress={() => setStep("warn")}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="رجوع"
            >
              <Text style={styles.ghostText}>رجوع</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, gap: SPACING.sm },
    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      gap: 8,
    },
    cardHead: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    cardTitle: {
      ...TYPOGRAPHY.h3,
      color: theme.textHighlight,
      writingDirection: "rtl",
      textAlign: "right",
    },
    body: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    line: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 6 },
    lineText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
      flex: 1,
    },
    inputWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.md,
      paddingHorizontal: 10,
      minHeight: 44,
    },
    input: { flex: 1, ...TYPOGRAPHY.body, minHeight: 40 },
    primaryBtn: {
      minHeight: 46,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.md,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: SPACING.md,
    },
    primaryText: { ...TYPOGRAPHY.h3 },
    ghostBtn: { minHeight: 40, alignItems: "center", justifyContent: "center" },
    ghostText: { ...TYPOGRAPHY.body, color: theme.textSecondary },
  });
