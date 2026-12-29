// src/screens/admin/AdminUiStringsScreen.tsx
//
// محرر نصوص الواجهة: كل مفتاح في ui_strings بيتعدل من هنا (أسماء التابات،
// عناوين الرئيسية، لافتات صفحة البطل والبروفايل). اللي مش متسجل في الجدول
// بيظهر بقيمته الافتراضية من الكود، والحفظ بيكتب الصف.
// محكوم بمفتاح ui.edit_strings.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import { fetchUiStrings, saveUiString } from "../../services/uiStrings";

/** القيم الافتراضية اللي في الكود — بتظهر لو الجدول لسه مش متسجل فيه الصف. */
const DEFAULTS: { key: string; scope: string; label: string; value: string }[] = [
  { key: "tab.home", scope: "tabs", label: "اسم تاب الرئيسية", value: "الرئيسية" },
  { key: "tab.events", scope: "tabs", label: "اسم تاب الأحداث", value: "الأحداث" },
  { key: "tab.teams", scope: "tabs", label: "اسم تاب الفرق", value: "الفرق" },
  { key: "tab.tools", scope: "tabs", label: "اسم تاب الأدوات", value: "الأدوات" },
  { key: "tab.profile", scope: "tabs", label: "اسم تاب الحساب", value: "الحساب" },
  {
    key: "home.sections_title",
    scope: "home",
    label: "عنوان «استكشف الأقسام»",
    value: "استكشف الأقسام",
  },
  {
    key: "home.sections_sub",
    scope: "home",
    label: "سطر تحت العنوان",
    value: "كل ما تحتاجه للاحتراف",
  },
  { key: "home.more_button", scope: "home", label: "زرار «عرض المزيد»", value: "عرض المزيد" },
  {
    key: "explore.title",
    scope: "screens",
    label: "عنوان «استكشف المزيد»",
    value: "استكشف المزيد",
  },
  {
    key: "explore.sub",
    scope: "screens",
    label: "سطر «استكشف المزيد»",
    value: "كل ما في التطبيق",
  },
  {
    key: "explore.more_soon",
    scope: "screens",
    label: "سطر أسفل «استكشف المزيد»",
    value: "سيتم إضافة المزيد مع الوقت",
  },
  { key: "hero.tab.overview", scope: "hero", label: "تاب البطل: نظرة عامة", value: "نظرة عامة" },
  {
    key: "hero.tab.gameplay",
    scope: "hero",
    label: "تاب البطل: أسلوب اللعب",
    value: "أسلوب اللعب",
  },
  { key: "hero.tab.matchups", scope: "hero", label: "تاب البطل: المواجهات", value: "المواجهات" },
  {
    key: "profile.about",
    scope: "profile",
    label: "قايمة البروفايل: عن التطبيق",
    value: "عن التطبيق",
  },
  {
    key: "profile.contact",
    scope: "profile",
    label: "قايمة البروفايل: تواصل معنا",
    value: "تواصل معنا",
  },
  {
    key: "profile.privacy",
    scope: "profile",
    label: "قايمة البروفايل: سياسة الخصوصية",
    value: "سياسة الخصوصية",
  },
  {
    key: "profile.terms",
    scope: "profile",
    label: "قايمة البروفايل: الشروط والأحكام",
    value: "الشروط والأحكام",
  },
];

const SCOPE_LABELS: Record<string, string> = {
  tabs: "التابات",
  home: "الرئيسية",
  screens: "الشاشات",
  hero: "صفحة البطل",
  profile: "البروفايل",
};

export default function AdminUiStringsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const rows = await fetchUiStrings();
    const next: Record<string, string> = {};
    for (const row of rows) next[row.key] = row.value_ar;
    setValues(next);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (key: string, scope: string) => {
    setBusy(key);
    const error = await saveUiString(key, values[key] ?? "", scope);
    setBusy(null);
    if (error) {
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: error.slice(0, 90) });
      return;
    }
    Toast.show({ type: "success", text1: "تم الحفظ" });
    await load();
  };

  const groups = useMemo(() => {
    const map = new Map<string, typeof DEFAULTS>();
    for (const item of DEFAULTS) {
      const list = map.get(item.scope) ?? [];
      list.push(item);
      map.set(item.scope, list);
    }
    return Array.from(map.entries());
  }, []);

  return (
    <View style={styles.container}>
      <CustomHeader title="نصوص الواجهة" subtitle="اللي بيتكتب في التطبيق" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {groups.map(([scope, items]) => (
          <View key={scope} style={styles.card}>
            <Text style={styles.cardTitle}>{SCOPE_LABELS[scope] ?? scope}</Text>
            {items.map((item) => (
              <View key={item.key} style={styles.row}>
                <Text style={styles.rowLabel}>{item.label}</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    value={values[item.key] ?? item.value}
                    onChangeText={(text) => setValues((prev) => ({ ...prev, [item.key]: text }))}
                    style={styles.input}
                    placeholder={item.value}
                    placeholderTextColor={theme.textMuted}
                    textAlign="right"
                  />
                  <TouchableOpacity
                    style={styles.saveButton}
                    onPress={() => void save(item.key, item.scope)}
                    disabled={busy === item.key}
                    accessibilityRole="button"
                    accessibilityLabel={`حفظ ${item.label}`}
                  >
                    <Text style={styles.saveText}>{busy === item.key ? "..." : "حفظ"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md, paddingTop: SCREEN_TOP_GAP },
    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      gap: SPACING.sm,
    },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    row: { gap: 6 },
    rowLabel: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    inputRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    input: {
      flex: 1,
      minHeight: 40,
      borderRadius: RADIUS.chip,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      paddingHorizontal: 10,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      writingDirection: "rtl",
    },
    saveButton: {
      minHeight: 40,
      paddingHorizontal: 14,
      borderRadius: RADIUS.chip,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    saveText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.onPrimaryFill,
    },
  });
