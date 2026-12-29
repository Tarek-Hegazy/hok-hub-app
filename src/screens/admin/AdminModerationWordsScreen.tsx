// src/screens/admin/AdminModerationWordsScreen.tsx
//
// الكلمات المسيئة: قايمة الكلمات الممنوعة، كل كلمة بشكل «علامة» وجنبها X للحذف،
// وفوقها خانة إضافة. الإضافة بترجّع 'exists' لو الكلمة موجودة بالفعل،
// فبنقول «موجودة بالفعل» بدل ما نضيف نسخة تانية.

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
import { supabase } from "../../lib/supabaseClient";
import { showAppAlert } from "../../lib/appAlert";
import CustomHeader from "../../components/shared/CustomHeader";

interface WordRow {
  id: number;
  word: string;
  lang: string;
  severity: string;
  created_at: string;
}

export default function AdminModerationWordsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [words, setWords] = useState<WordRow[]>([]);
  const [lang, setLang] = useState<"ar" | "en">("ar");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: readError } = await supabase
      .from("moderation_words")
      .select("id, word, lang, severity, created_at")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (readError) {
      setError(readError.message);
      return;
    }
    setError(null);
    setWords((data ?? []) as WordRow[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const add = async () => {
    const value = draft.trim();
    if (!value || busy) return;
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc("moderation_word_add", {
      p_word: value,
      p_lang: lang,
    });
    setBusy(false);
    if (rpcError) {
      Toast.show({ type: "error", text1: "مش اتدخلت", text2: rpcError.message });
      return;
    }
    if (data === "exists") {
      Toast.show({
        type: "info",
        text1: "موجودة بالفعل",
        text2: `الكلمة «${value}» مضافة من قبل`,
      });
      return;
    }
    setDraft("");
    Toast.show({ type: "success", text1: "اتضافت", text2: value });
    await load();
  };

  const remove = (row: WordRow) => {
    showAppAlert("حذف الكلمة", `«${row.word}» هتشال من الفلتر.`, [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: async () => {
          const { error: rpcError } = await supabase.rpc("moderation_word_delete", {
            p_id: row.id,
          });
          if (rpcError) {
            Toast.show({ type: "error", text1: "فشل الحذف", text2: rpcError.message });
            return;
          }
          setWords((prev) => prev.filter((item) => item.id !== row.id));
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="الكلمات المسيئة" />
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.addCard}>
          <Text style={styles.label}>إضافة كلمة</Text>
          <View style={styles.addRow}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder={lang === "ar" ? "اكتب الكلمة بالعربي" : "Type the English word"}
              placeholderTextColor={theme.textMuted}
              textAlign="right"
              onSubmitEditing={() => void add()}
              returnKeyType="done"
            />
            <TouchableOpacity style={styles.addButton} onPress={() => void add()} disabled={busy}>
              {busy ? (
                <ActivityIndicator color={theme.onPrimaryFill} />
              ) : (
                <Text style={styles.addText}>إضافة</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.langRow}>
            {(["ar", "en"] as const).map((item) => {
              const active = lang === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setLang(item)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {item === "ar" ? "عربي" : "إنجليزي"}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <Text style={styles.count}>{words.length} كلمة</Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: SPACING.lg }} color={theme.primary} />
        ) : error ? (
          <Text style={styles.empty}>تعذر تحميل القايمة: {error}</Text>
        ) : (
          <View style={styles.tags}>
            {words.map((row) => (
              <View key={row.id} style={styles.tag}>
                <Text style={styles.tagText}>{row.word}</Text>
                <TouchableOpacity onPress={() => remove(row)} hitSlop={8}>
                  <Ionicons name="close" size={15} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            ))}
            {words.length === 0 ? <Text style={styles.empty}>لا توجد كلمات بعد</Text> : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    body: { padding: SPACING.md, gap: 14 },
    addCard: {
      backgroundColor: theme.surface,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      padding: 12,
      gap: 10,
    },
    label: { ...TYPOGRAPHY.caption, color: theme.textPrimary, textAlign: "right" },
    addRow: { flexDirection: "row-reverse", gap: 8, alignItems: "center" },
    input: {
      flex: 1,
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      backgroundColor: theme.background,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    addButton: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.card,
      paddingHorizontal: 16,
      paddingVertical: 10,
      minWidth: 72,
      alignItems: "center",
    },
    addText: { ...TYPOGRAPHY.caption, color: theme.onPrimaryFill },
    langRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    chipActive: { backgroundColor: theme.selectedFill },
    chipText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    chipTextActive: { color: theme.onSelectedFill },
    count: { ...TYPOGRAPHY.caption, color: theme.textMuted, marginRight: "auto" },
    tags: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
    tag: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.surface,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    tagText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    empty: {
      ...TYPOGRAPHY.caption,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: SPACING.md,
    },
  });
