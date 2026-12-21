// «تحديث التطبيق»: الأدمن بيحدد أحدث إصدار متاح، لينك صفحة المتجر، وهل التحديث
// إجباري. القيم دي بيتقراها فحص التحديث جوه التطبيق، فمفيش حاجة محتاجة أوتا.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import { fetchAppSettings, saveAppSetting } from "../../services/appSettings";
import { FORCED_KEY, LATEST_VERSION_KEY, STORE_URL_KEY } from "../../services/appUpdate";
import { APP_VERSION } from "../../lib/appVersion";
import { PLAY_STORE_URL } from "../../config/site";
import { userErrorMessage } from "../../lib/userMessages";

export default function AdminAppUpdateScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [version, setVersion] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [forced, setForced] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const settings = await fetchAppSettings([LATEST_VERSION_KEY, STORE_URL_KEY, FORCED_KEY]);
    setVersion(settings[LATEST_VERSION_KEY] ?? "");
    setStoreUrl(settings[STORE_URL_KEY] ?? "");
    setForced(/^(1|true|yes|on)$/i.test((settings[FORCED_KEY] ?? "").trim()));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const errors = [
        await saveAppSetting(LATEST_VERSION_KEY, version.trim()),
        await saveAppSetting(STORE_URL_KEY, storeUrl.trim()),
        await saveAppSetting(FORCED_KEY, forced ? "1" : "0"),
      ].filter(Boolean);
      if (errors.length) {
        Toast.show({ type: "error", text1: "الحفظ فشل", text2: userErrorMessage(errors[0]) });
        return;
      }
      Toast.show({
        type: "success",
        text1: "اتحفظ",
        text2: "الإعدادات دي بيقراها فحص التحديث على طول.",
      });
    } finally {
      setSaving(false);
    }
  };

  const forcedBlocked = forced && !storeUrl.trim();

  return (
    <View style={styles.screen}>
      <CustomHeader title="تحديث التطبيق" subtitle="أحدث إصدار وإجباري أو اختياري" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.label}>أحدث إصدار متاح</Text>
          <TextInput
            style={styles.input}
            value={version}
            onChangeText={setVersion}
            placeholder={APP_VERSION}
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            textAlign="right"
          />
          <Text style={styles.hint}>
            إصدار التطبيق الحالي {APP_VERSION}. لو الرقم اللي هنا أحدث منه، المودال بيظهر للمستخدمين.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>لينك صفحة المتجر</Text>
          <TextInput
            style={styles.input}
            value={storeUrl}
            onChangeText={setStoreUrl}
            placeholder={PLAY_STORE_URL}
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            keyboardType="url"
            textAlign="right"
          />
          <Text style={styles.hint}>
            فاضي = مفيش زرار تنزيل، والمودال بيتقفل عادي. املاه بعد ما التطبيق ينشر على جوجل بلاي.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.switchRow}>
            <Switch
              value={forced}
              onValueChange={setForced}
              trackColor={{ false: theme.border, true: theme.primary }}
            />
            <View style={styles.switchText}>
              <Text style={styles.label}>تحديث إجباري</Text>
              <Text style={styles.hint}>
                مفعّل = مفيش علامة إغلاق، والمستخدم مش هيقدر يكمّل غير لما يحدّث.
              </Text>
            </View>
          </View>
          {forcedBlocked ? (
            <View style={styles.warnRow}>
              <Ionicons name="alert-circle-outline" size={16} color={theme.error} />
              <Text style={styles.warnText}>
                الإجباري محتاج لينك متجر، وإلا المستخدم هيتقفل عليه. لحد ما تحط اللينك، المودال هيتقفل عادي.
              </Text>
            </View>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={() => void save()}
          disabled={saving}
          accessibilityRole="button"
        >
          <Text style={styles.saveText}>{saving ? "بيحفظ..." : "حفظ"}</Text>
        </TouchableOpacity>

        {loading ? <Text style={styles.loadingText}>بيحمّل الإعدادات...</Text> : null}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.md, gap: SPACING.sm },
    card: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      padding: SPACING.md,
      gap: SPACING.xs,
    },
    label: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
    },
    input: {
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.background,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      paddingHorizontal: SPACING.sm,
    },
    hint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: "right",
    },
    switchRow: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    switchText: { flex: 1, gap: 2 },
    warnRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 6, marginTop: 6 },
    warnText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.error,
      textAlign: "right",
    },
    saveButton: {
      marginTop: SPACING.sm,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    saveButtonDisabled: { opacity: 0.6 },
    saveText: { fontFamily: APP_FONT.bold, fontSize: TYPE.body, color: theme.onPrimaryFill },
    loadingText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textMuted,
      textAlign: "center",
    },
  });
