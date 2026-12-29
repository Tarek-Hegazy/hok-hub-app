// src/screens/admin/AdminPostsScreen.tsx
//
// «إدارة البوستات» على community_events — نفس الجدول اللي شاشة المجتمع بتقرا
// منه، فمفيش نسخة تانية من البيانات.
//
// الأفعال: تثبيت فوق (is_pinned)، إعلان رسمي (is_official)، إخفاء عن الشاشة
// (is_hidden)، وحذف ناعم (is_active = false) بدل مسح الصف، وتعديل نص البوست
// (العنوان + الوصف + اللصيقة) من نفس اللوحة.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { formatDate } from "../../lib/format";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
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
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import { supabase } from "../../lib/supabaseClient";
import { setCommunityEventFlag, updateCommunityEventText } from "../../services/eventsService";

interface PostRow {
  id: string;
  title: string;
  description: string | null;
  event_label: string | null;
  created_at: string;
  is_active: boolean;
  is_pinned: boolean | null;
  is_official: boolean | null;
  is_hidden: boolean | null;
}

export default function AdminPostsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // تعديل نص البوست: نفس الصف اللي في community_events، فالحفظ بيبان في
  // شاشة المجتمع على طول من غير نشر أو تحديث.
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: loadError } = await supabase
      .from("community_events")
      .select(
        "id,title,description,event_label,created_at,is_active,is_pinned,is_official,is_hidden",
      )
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);
    if (loadError) {
      setError("مقدرتش أقرأ البوستات: " + loadError.message.slice(0, 80));
      setPosts([]);
    } else {
      setPosts((data ?? []) as PostRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = search.trim();
    if (!needle) return posts;
    return posts.filter((post) => (post.title ?? "").includes(needle));
  }, [posts, search]);

  const toggle = async (
    post: PostRow,
    key: "is_pinned" | "is_official" | "is_hidden" | "is_active",
  ) => {
    if (busyId) return;
    setBusyId(post.id);
    const next = !(post[key] === true);
    try {
      await setCommunityEventFlag(post.id, { [key]: next });
      setPosts((current) =>
        current.map((row) => (row.id === post.id ? { ...row, [key]: next } : row)),
      );
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "لم يتم الحفظ",
        text2: String((error as Error)?.message ?? "").slice(0, 80),
      });
    } finally {
      setBusyId(null);
    }
  };

  const openEdit = (post: PostRow) => {
    setEditId(post.id);
    setEditTitle(post.title ?? "");
    setEditDescription(post.description ?? "");
    setEditLabel(post.event_label ?? "");
  };

  const closeEdit = () => {
    if (saving) return;
    setEditId(null);
  };

  const saveEdit = async () => {
    if (!editId || saving) return;
    if (!editTitle.trim()) {
      Toast.show({ type: "error", text1: "العنوان فاضي", text2: "اكتب عنوان البوست الأول" });
      return;
    }
    setSaving(true);
    try {
      await updateCommunityEventText(editId, {
        title: editTitle,
        description: editDescription,
        event_label: editLabel,
      });
      setPosts((current) =>
        current.map((row) =>
          row.id === editId
            ? {
                ...row,
                title: editTitle.trim(),
                description: editDescription.trim(),
                event_label: editLabel.trim() || null,
              }
            : row,
        ),
      );
      setEditId(null);
      Toast.show({ type: "success", text1: "تم الحفظ", text2: "التعديل ظاهر في التطبيق" });
    } catch (saveError) {
      Toast.show({
        type: "error",
        text1: "لم يتم الحفظ",
        text2: String((saveError as Error)?.message ?? "").slice(0, 80),
      });
    } finally {
      setSaving(false);
    }
  };

  const dateOf = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : formatDate(date, { short: true });
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="إدارة البوستات" subtitle="تثبيت وإعلان وإخفاء" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchBox}>
          <Ionicons name="search" size={14} color={theme.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث بعنوان البوست..."
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
          />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : error ? (
          <Text style={styles.warnText}>{error}</Text>
        ) : filtered.length === 0 ? (
          <Text style={styles.warnText}>لا توجد منشورات.</Text>
        ) : (
          filtered.map((post) => (
            <View key={post.id} style={[styles.card, post.is_hidden === true && styles.cardHidden]}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {post.title}
                </Text>
                <Text style={styles.cardDate}>{dateOf(post.created_at)}</Text>
              </View>

              <View style={styles.badges}>
                {post.is_pinned === true ? <Text style={styles.badgePinned}>مثبّت</Text> : null}
                {post.is_official === true ? (
                  <Text style={styles.badgeOfficial}>إعلان رسمي</Text>
                ) : null}
                {post.is_hidden === true ? <Text style={styles.badgeHidden}>مخفي</Text> : null}
                {post.is_active === false ? <Text style={styles.badgeOff}>موقوف</Text> : null}
              </View>

              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.action}
                  onPress={() => openEdit(post)}
                  disabled={busyId === post.id}
                  accessibilityRole="button"
                  accessibilityLabel="تعديل نص البوست"
                >
                  <Ionicons name="create-outline" size={13} color={theme.primary} />
                  <Text style={styles.actionText}>تعديل</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.action, post.is_pinned === true && styles.actionOn]}
                  onPress={() => void toggle(post, "is_pinned")}
                  disabled={busyId === post.id}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="pin-outline"
                    size={13}
                    color={post.is_pinned === true ? theme.onPrimaryFill : theme.primary}
                  />
                  <Text style={[styles.actionText, post.is_pinned === true && styles.actionTextOn]}>
                    {post.is_pinned === true ? "إلغاء التثبيت" : "تثبيت"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.action, post.is_official === true && styles.actionOn]}
                  onPress={() => void toggle(post, "is_official")}
                  disabled={busyId === post.id}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="megaphone-outline"
                    size={13}
                    color={post.is_official === true ? theme.onPrimaryFill : theme.primary}
                  />
                  <Text
                    style={[styles.actionText, post.is_official === true && styles.actionTextOn]}
                  >
                    {post.is_official === true ? "إلغاء الإعلان" : "إعلان رسمي"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.action, post.is_hidden === true && styles.actionOn]}
                  onPress={() => void toggle(post, "is_hidden")}
                  disabled={busyId === post.id}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name={post.is_hidden === true ? "eye-outline" : "eye-off-outline"}
                    size={13}
                    color={post.is_hidden === true ? theme.onPrimaryFill : theme.primary}
                  />
                  <Text style={[styles.actionText, post.is_hidden === true && styles.actionTextOn]}>
                    {post.is_hidden === true ? "إظهار" : "إخفاء"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.action, post.is_active === false && styles.actionOn]}
                  onPress={() => void toggle(post, "is_active")}
                  disabled={busyId === post.id}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name={post.is_active === false ? "refresh-outline" : "trash-outline"}
                    size={13}
                    color={post.is_active === false ? theme.onPrimaryFill : theme.error}
                  />
                  <Text
                    style={[
                      styles.actionText,
                      post.is_active === false && styles.actionTextOn,
                      post.is_active !== false && { color: theme.error },
                    ]}
                  >
                    {post.is_active === false ? "إرجاع" : "حذف"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={editId !== null} transparent animationType="fade" onRequestClose={closeEdit}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>تعديل نص البوست</Text>
            <Text style={styles.modalHint}>
              يظهر الحفظ في شاشة المجتمع مباشرة — الصف نفسه، ولا توجد نسخة أخرى.
            </Text>

            <Text style={styles.fieldLabel}>العنوان</Text>
            <TextInput
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="عنوان البوست"
              placeholderTextColor={theme.textMuted}
              style={styles.fieldInput}
            />

            <Text style={styles.fieldLabel}>الوصف</Text>
            <TextInput
              value={editDescription}
              onChangeText={setEditDescription}
              placeholder="نص البوست"
              placeholderTextColor={theme.textMuted}
              style={[styles.fieldInput, styles.fieldInputMultiline]}
              multiline
              textAlignVertical="top"
            />

            <Text style={styles.fieldLabel}>اللصيقة (بادج)</Text>
            <TextInput
              value={editLabel}
              onChangeText={setEditLabel}
              placeholder="مثال: تبادل أكواد"
              placeholderTextColor={theme.textMuted}
              style={styles.fieldInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalSave]}
                onPress={() => void saveEdit()}
                disabled={saving}
                accessibilityRole="button"
              >
                {saving ? (
                  <ActivityIndicator color={theme.onPrimaryFill} />
                ) : (
                  <Text style={styles.modalSaveText}>حفظ</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalCancel]}
                onPress={closeEdit}
                disabled={saving}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>إلغاء</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.sm, paddingTop: SCREEN_TOP_GAP },
    searchBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.inputBackground,
      paddingHorizontal: SPACING.md,
    },
    searchInput: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingVertical: 6,
    },
    center: { paddingVertical: SPACING.xl, alignItems: "center" },
    warnText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.warning,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    cardHidden: { opacity: 0.65 },
    cardHead: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: SPACING.sm,
    },
    cardTitle: {
      flex: 1,
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cardDate: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    badges: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 5 },
    badgePinned: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.primary,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      borderRadius: RADIUS.xs,
      paddingHorizontal: 5,
      paddingVertical: 1,
      writingDirection: "rtl",
    },
    badgeOfficial: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.onPrimaryFill,
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.xs,
      paddingHorizontal: 5,
      paddingVertical: 1,
      writingDirection: "rtl",
    },
    badgeHidden: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.xs,
      paddingHorizontal: 5,
      paddingVertical: 1,
      writingDirection: "rtl",
    },
    badgeOff: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.error,
      borderWidth: BORDER.hairline,
      borderColor: theme.error,
      borderRadius: RADIUS.xs,
      paddingHorizontal: 5,
      paddingVertical: 1,
      writingDirection: "rtl",
    },
    actions: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 5 },
    action: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      minHeight: MIN_TOUCH_TARGET - 4,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    actionOn: { backgroundColor: theme.primaryFill, borderColor: theme.primary },
    actionText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    actionTextOn: { color: theme.onPrimaryFill },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      padding: SPACING.lg,
    },
    modalCard: {
      gap: SPACING.xs,
      padding: SPACING.lg,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    modalTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    modalHint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: SPACING.xs,
    },
    fieldLabel: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.xs,
    },
    fieldInput: {
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.inputBackground,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    fieldInputMultiline: { minHeight: 92 },
    modalActions: {
      flexDirection: "row-reverse",
      gap: SPACING.sm,
      marginTop: SPACING.md,
    },
    modalButton: {
      flex: 1,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
    },
    modalSave: { backgroundColor: theme.primaryFill, borderColor: theme.primary },
    modalSaveText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    modalCancel: { backgroundColor: theme.surfaceElevated, borderColor: theme.goldBorder },
    modalCancelText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
  });
