// src/screens/admin/AdminFontsScreen.tsx
//
// إدارة خطوط التطبيق: قايمة الخطوط المرفوعة، تفعيل واحد منها، أو الرجوع للخط
// المدمج (Tajawal). التفعيل بيكتب في app_fonts، والتطبيق بيقرأ الصف المفعّل
// ويحمّل ملفه وقت التشغيل — يعني مفيش build ولا أوتا.
//
// رفع الملف نفسه بيتم على Supabase Storage (بَكِت fonts) من الداشبورد أو أي
// أداة، وبعدها بتلزق الرابط العام هنا. مفيش منتقي ملفات جوه التطبيق لأن ده
// محتاج موديول نيتف جديد (build)، وإحنا ماشيين أوتا.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import {
  AppFontRow,
  activateAppFont,
  addAppFont,
  deactivateAppFonts,
  deleteAppFont,
  listAppFonts,
} from "../../services/appFonts";
import { showAppAlert } from "../../lib/appAlert";
import CustomHeader from "../../components/shared/CustomHeader";

export default function AdminFontsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [fonts, setFonts] = useState<AppFontRow[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [boldUrl, setBoldUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const rows = await listAppFonts();
      setFonts(rows);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل الخطوط");
    }
  }, []);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const handleAdd = useCallback(async () => {
    const cleanName = name.trim();
    const cleanUrl = url.trim();
    if (!cleanName || !cleanUrl) {
      Toast.show({ type: "error", text1: "اكتب اسم الخط ورابط الملف" });
      return;
    }
    if (!/^https?:\/\//i.test(cleanUrl)) {
      Toast.show({ type: "error", text1: "الرابط لازم يبدأ بـ https://" });
      return;
    }
    if (!/\.(ttf|otf)(\?|$)/i.test(cleanUrl)) {
      Toast.show({ type: "error", text1: "الملف لازم يكون ttf أو otf" });
      return;
    }
    setBusy(true);
    try {
      await addAppFont(cleanName, cleanUrl, boldUrl);
      setName("");
      setUrl("");
      setBoldUrl("");
      await load();
      Toast.show({ type: "success", text1: "اتضاف. فعّله عشان يشتغل" });
    } catch (e) {
      Toast.show({ type: "error", text1: e instanceof Error ? e.message : "فشلت الإضافة" });
    } finally {
      setBusy(false);
    }
  }, [boldUrl, load, name, url]);

  const handleActivate = useCallback(
    async (id: number) => {
      setBusy(true);
      try {
        await activateAppFont(id);
        await load();
        Toast.show({ type: "success", text1: "اتفعّل. هيظهر للمستخدمين على أول فتحة للتطبيق" });
      } catch (e) {
        Toast.show({ type: "error", text1: e instanceof Error ? e.message : "فشل التفعيل" });
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const handleReset = useCallback(async () => {
    setBusy(true);
    try {
      await deactivateAppFonts();
      await load();
      Toast.show({ type: "success", text1: "رجعنا للخط المدمج" });
    } catch (e) {
      Toast.show({ type: "error", text1: e instanceof Error ? e.message : "فشل الرجوع" });
    } finally {
      setBusy(false);
    }
  }, [load]);

  const handleDelete = useCallback(
    (row: AppFontRow) => {
      showAppAlert("حذف خط", `تحذف «${row.name}»؟`, [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteAppFont(row.id);
              await load();
            } catch (e) {
              Toast.show({ type: "error", text1: e instanceof Error ? e.message : "فشل الحذف" });
            }
          },
        },
      ]);
    },
    [load],
  );

  return (
    <View style={styles.root}>
      <CustomHeader title="إدارة الخطوط" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.hint}>
          ارفع ملف الخط (ttf أو otf) على التخزين، والصق رابطه هنا. التفعيل بيغيّر خط
          التطبيق كله من غير تحديث.
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>اسم الخط</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="مثال: Tajawal Bold"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
          />
          <Text style={styles.label}>رابط الملف (ttf / otf)</Text>
          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="https://…/font.ttf"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.label}>رابط الخط العريض (اختياري)</Text>
          <TextInput
            value={boldUrl}
            onChangeText={setBoldUrl}
            placeholder="https://…/font-bold.ttf"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            style={[styles.primaryButton, busy && styles.disabled]}
            onPress={handleAdd}
            disabled={busy}
          >
            <Text style={styles.primaryButtonText}>إضافة خط</Text>
          </TouchableOpacity>
        </View>

        {loading ? <ActivityIndicator style={styles.loader} color={theme.primary} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {fonts.map((row) => (
          <View key={row.id} style={[styles.card, row.is_active && styles.activeCard]}>
            <View style={styles.rowHead}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{row.name}</Text>
                <Text style={styles.rowUrl} numberOfLines={1}>
                  {row.regular_url}
                </Text>
              </View>
              {row.is_active ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>مفعّل</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.rowActions}>
              <TouchableOpacity
                style={[styles.smallButton, row.is_active && styles.disabled]}
                onPress={() => handleActivate(row.id)}
                disabled={busy || row.is_active}
              >
                <Ionicons name="checkmark" size={15} color={theme.onPrimaryFill} />
                <Text style={styles.smallButtonText}>تفعيل</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteButton} onPress={() => handleDelete(row)}>
                <Ionicons name="trash-outline" size={15} color={theme.danger} />
                <Text style={styles.deleteText}>حذف</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {!loading && fonts.length === 0 ? (
          <Text style={styles.empty}>مفيش خطوط مرفوعة. التطبيق شغال على المدمج (Tajawal).</Text>
        ) : null}

        <TouchableOpacity style={styles.resetButton} onPress={handleReset} disabled={busy}>
          <Ionicons name="refresh" size={15} color={theme.textPrimary} />
          <Text style={styles.resetText}>الرجوع للخط المدمج</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, paddingBottom: 40 },
    hint: {
      ...TYPOGRAPHY.body,
      color: theme.textMuted,
      lineHeight: 21,
      marginBottom: SPACING.md,
    },
    card: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.thin,
      borderColor: theme.border,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    activeCard: { borderColor: theme.primary },
    label: {
      ...TYPOGRAPHY.label,
      color: theme.textMuted,
      marginBottom: 6,
      marginTop: SPACING.sm,
    },
    input: {
      backgroundColor: theme.surface,
      borderWidth: BORDER.thin,
      borderColor: theme.border,
      borderRadius: RADIUS.card,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: theme.textPrimary,
      ...TYPOGRAPHY.body,
      textAlign: "right",
    },
    primaryButton: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.card,
      paddingVertical: 12,
      alignItems: "center",
      marginTop: SPACING.md,
    },
    primaryButtonText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
    disabled: { opacity: 0.45 },
    loader: { marginVertical: SPACING.md },
    error: { ...TYPOGRAPHY.body, color: theme.dangerDeep, marginBottom: SPACING.sm },
    rowHead: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
    rowText: { flex: 1 },
    rowTitle: { ...TYPOGRAPHY.h5, color: theme.textPrimary, textAlign: "right" },
    rowUrl: { ...TYPOGRAPHY.caption, color: theme.textMuted, marginTop: 3, textAlign: "right" },
    badge: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.xs,
      paddingHorizontal: 8,
      paddingVertical: 3,
      marginStart: SPACING.sm,
    },
    badgeText: { ...TYPOGRAPHY.caption, color: theme.onPrimaryFill },
    rowActions: { flexDirection: "row-reverse", gap: SPACING.sm, marginTop: SPACING.md },
    smallButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.card,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    smallButtonText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
    deleteButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderWidth: BORDER.thin,
      borderColor: theme.border,
      borderRadius: RADIUS.card,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    deleteText: { ...TYPOGRAPHY.button, color: theme.dangerDeep },
    empty: { ...TYPOGRAPHY.body, color: theme.textMuted, textAlign: "center", marginVertical: SPACING.lg },
    resetButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderWidth: BORDER.thin,
      borderColor: theme.border,
      borderRadius: RADIUS.card,
      paddingVertical: 12,
      marginTop: SPACING.sm,
    },
    resetText: { ...TYPOGRAPHY.button, color: theme.textPrimary },
  });
