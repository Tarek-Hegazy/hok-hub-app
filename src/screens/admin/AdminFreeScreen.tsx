// «إدارة الشاشة الحرّة»: الأدمن بيضيف بلوكات (صورة / نص / شارة / زرار بلينك)،
// بيرتّبها بأسهم فوق وتحت، بيخفيها أو يظهرها، وبيحذفها. مفيش محتوى ثابت في
// الكود — الشاشة اللي المستخدم بيشوفها بتقرا نفس الجدول.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { parseIntegerInRange, sanitizeIntegerText } from "../../lib/numericInput";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import {
  FREE_SCREEN_BANNER_SUBTITLE,
  FREE_SCREEN_BANNER_TITLE,
  fetchAppSettings,
  saveAppSetting,
} from "../../services/appSettings";
import {
  BLOCK_KIND_LABELS,
  FreeBlock,
  FreeBlockKind,
  deleteFreeBlock,
  fetchAllFreeBlocks,
  moveFreeBlock,
  saveFreeBlock,
  setFreeBlockVisible,
} from "../../services/freeScreen";

const KINDS: FreeBlockKind[] = ["image", "text", "badge", "button"];

const EMPTY: Partial<FreeBlock> = {
  kind: "text",
  title: "",
  body: "",
  image_url: "",
  link_url: "",
  sort_order: 0,
  is_visible: true,
};

export default function AdminFreeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [blocks, setBlocks] = useState<FreeBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<FreeBlock> | null>(null);
  const [saving, setSaving] = useState(false);
  // نص ترتيب العرض زي ما المستخدم كتبه — بيتحقق قبل الحفظ.
  const [sortOrderText, setSortOrderText] = useState<string | null>(null);
  // عنوان وسطر بانر الرئيسية: من app_settings، والأدمن هو اللي بيكتبهم.
  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerSubtitle, setBannerSubtitle] = useState("");
  const [savingBanner, setSavingBanner] = useState(false);

  const loadBannerText = useCallback(async () => {
    const settings = await fetchAppSettings([
      FREE_SCREEN_BANNER_TITLE,
      FREE_SCREEN_BANNER_SUBTITLE,
    ]);
    setBannerTitle(settings[FREE_SCREEN_BANNER_TITLE] ?? "");
    setBannerSubtitle(settings[FREE_SCREEN_BANNER_SUBTITLE] ?? "");
  }, []);

  const saveBannerText = async () => {
    setSavingBanner(true);
    const firstError =
      (await saveAppSetting(FREE_SCREEN_BANNER_TITLE, bannerTitle)) ??
      (await saveAppSetting(FREE_SCREEN_BANNER_SUBTITLE, bannerSubtitle));
    setSavingBanner(false);
    if (firstError) {
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: firstError.slice(0, 90) });
      return;
    }
    Toast.show({ type: "success", text1: "تم الحفظ", text2: "تم تحديث عنوان البانر." });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBlocks(await fetchAllFreeBlocks());
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : String(loadError);
      setError("مقدرتش أقرأ البلوكات: " + message.slice(0, 80));
      setBlocks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    void loadBannerText();
  }, [load, loadBannerText]);

  const save = async () => {
    if (!draft) return;
    const sortOrder = parseIntegerInRange(sortOrderText ?? String(draft.sort_order ?? 0), 0, 999);
    if (sortOrder === null) {
      Toast.show({ type: "error", text1: "ترتيب غير صحيح", text2: "اكتب رقم صحيح من 0 لـ999." });
      return;
    }
    const needsImage = draft.kind === "image";
    if (needsImage && !draft.image_url?.trim()) {
      Toast.show({ type: "error", text1: "ناقص صورة", text2: "بلوك الصورة محتاج رابط صورة." });
      return;
    }
    if (!needsImage && !draft.title?.trim() && !draft.body?.trim()) {
      Toast.show({ type: "error", text1: "ناقص محتوى", text2: "اكتب عنوان أو نص." });
      return;
    }
    setSaving(true);
    try {
      await saveFreeBlock({ ...draft, sort_order: sortOrder });
      setSortOrderText(null);
      setDraft(null);
      await load();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : String(saveError);
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: message.slice(0, 90) });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (block: FreeBlock) => {
    try {
      await setFreeBlockVisible(block.id, !block.is_visible);
      await load();
    } catch {
      Toast.show({ type: "error", text1: "لم يتم الحفظ" });
    }
  };

  const move = async (block: FreeBlock, direction: -1 | 1) => {
    try {
      await moveFreeBlock(blocks, block.id, direction);
      await load();
    } catch {
      Toast.show({ type: "error", text1: "لم يتم التحريك" });
    }
  };

  const remove = async (block: FreeBlock) => {
    try {
      await deleteFreeBlock(block.id);
      await load();
    } catch {
      Toast.show({ type: "error", text1: "لم يتم الحذف" });
    }
  };

  if (draft) {
    return (
      <View style={styles.root}>
        <CustomHeader
          title={draft.id ? "تعديل بلوك" : "بلوك جديد"}
          subtitle="الشاشة الحرّة"
          canGoBack
        />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>النوع</Text>
          <View style={styles.kindRow}>
            {KINDS.map((kind) => {
              const selected = (draft.kind ?? "text") === kind;
              return (
                <TouchableOpacity
                  key={kind}
                  onPress={() => setDraft({ ...draft, kind })}
                  style={[styles.kindChip, selected && styles.kindChipSelected]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.kindChipText, selected && styles.kindChipTextSelected]}>
                    {BLOCK_KIND_LABELS[kind]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>{draft.kind === "badge" ? "نص الشارة" : "العنوان"}</Text>
          <TextInput
            value={draft.title ?? ""}
            onChangeText={(value) => setDraft({ ...draft, title: value })}
            style={styles.input}
            placeholder="عنوان قصير"
            placeholderTextColor={theme.textMuted}
            maxLength={80}
          />

          {(draft.kind === "text" || draft.kind === "button") && (
            <>
              <Text style={styles.label}>النص</Text>
              <TextInput
                value={draft.body ?? ""}
                onChangeText={(value) => setDraft({ ...draft, body: value })}
                style={[styles.input, styles.multiline]}
                placeholder="اكتب ما تريده"
                placeholderTextColor={theme.textMuted}
                multiline
                maxLength={600}
              />
            </>
          )}

          {draft.kind === "image" && (
            <>
              <Text style={styles.label}>رابط الصورة</Text>
              <TextInput
                value={draft.image_url ?? ""}
                onChangeText={(value) => setDraft({ ...draft, image_url: value })}
                style={styles.input}
                placeholder="https://..."
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
              />
              {draft.image_url ? (
                <ImageWithFallback
                  uri={draft.image_url}
                  style={styles.preview}
                  contentFit="cover"
                />
              ) : null}
            </>
          )}

          {draft.kind === "button" && (
            <>
              <Text style={styles.label}>اللينك</Text>
              <TextInput
                value={draft.link_url ?? ""}
                onChangeText={(value) => setDraft({ ...draft, link_url: value })}
                style={styles.input}
                placeholder="https://..."
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
              />
            </>
          )}

          <Text style={styles.label}>الترتيب (الأصغر يظهر الأول)</Text>
          <TextInput
            value={sortOrderText ?? String(draft.sort_order ?? 0)}
            onChangeText={(value) => setSortOrderText(sanitizeIntegerText(value, 3))}
            style={styles.input}
            keyboardType="number-pad"
          />

          <View style={styles.switchRow}>
            <Text style={styles.label}>ظاهر</Text>
            <Switch
              value={draft.is_visible !== false}
              onValueChange={(value) => setDraft({ ...draft, is_visible: value })}
              trackColor={{ false: theme.surfaceElevated, true: theme.primary }}
              thumbColor={theme.textPrimary}
              ios_backgroundColor={theme.surfaceElevated}
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.disabledButton]}
            onPress={() => void save()}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving ? (
              <ActivityIndicator color={theme.onPrimaryFill} />
            ) : (
              <Text style={styles.primaryText}>حفظ</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.ghostButton}
            onPress={() => setDraft(null)}
            accessibilityRole="button"
          >
            <Text style={styles.ghostText}>إلغاء</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CustomHeader title="الشاشة الحرّة" subtitle="إدارة البلوكات" canGoBack />
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
          showsVerticalScrollIndicator={false}
        >
          {!!error && <Text style={styles.errorText}>{error}</Text>}

          {/* البانر في الرئيسية بيظهر بس لما يبقى فيه بلوك ظاهر، ونصه من هنا. */}
          <View style={styles.bannerCard}>
            <Text style={styles.bannerHeading}>عنوان بانر الرئيسية</Text>
            <Text style={styles.bannerHint}>
              يختفي البانر من الرئيسية إن لم يكن هناك أي بلوك ظاهر. وإذا تركت العنوان فارغًا تظهر
              «الشاشة الحرّة».
            </Text>
            <TextInput
              value={bannerTitle}
              onChangeText={setBannerTitle}
              placeholder="الشاشة الحرّة"
              placeholderTextColor={theme.textMuted}
              style={styles.input}
              maxLength={40}
            />
            <TextInput
              value={bannerSubtitle}
              onChangeText={setBannerSubtitle}
              placeholder="محتوى مختار من فريق HOK Hub"
              placeholderTextColor={theme.textMuted}
              style={styles.input}
              maxLength={60}
            />
            <TouchableOpacity
              style={[styles.ghostButton, savingBanner && styles.disabledButton]}
              onPress={() => void saveBannerText()}
              disabled={savingBanner}
              accessibilityRole="button"
            >
              {savingBanner ? (
                <ActivityIndicator color={theme.primary} />
              ) : (
                <Text style={styles.ghostText}>حفظ عنوان البانر</Text>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => setDraft({ ...EMPTY })}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={16} color={theme.onPrimaryFill} />
            <Text style={styles.primaryText}>بلوك جديد</Text>
          </TouchableOpacity>

          {blocks.map((block, index) => (
            <View key={block.id} style={[styles.card, !block.is_visible && styles.cardHidden]}>
              <View style={styles.cardHead}>
                <Text style={styles.cardKind}>{BLOCK_KIND_LABELS[block.kind]}</Text>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {block.title ?? block.body ?? block.image_url ?? "بدون عنوان"}
                </Text>
              </View>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => void move(block, -1)}
                  disabled={index === 0}
                  accessibilityRole="button"
                  accessibilityLabel="طلّع فوق"
                >
                  <Ionicons
                    name="chevron-up"
                    size={16}
                    color={index === 0 ? theme.textMuted : theme.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => void move(block, 1)}
                  disabled={index === blocks.length - 1}
                  accessibilityRole="button"
                  accessibilityLabel="نزّل تحت"
                >
                  <Ionicons
                    name="chevron-down"
                    size={16}
                    color={index === blocks.length - 1 ? theme.textMuted : theme.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => void toggle(block)}
                  accessibilityRole="button"
                  accessibilityLabel={block.is_visible ? "اخفي" : "اظهر"}
                >
                  <Ionicons
                    name={block.is_visible ? "eye-outline" : "eye-off-outline"}
                    size={16}
                    color={block.is_visible ? theme.success : theme.textMuted}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => setDraft({ ...block })}
                  accessibilityRole="button"
                  accessibilityLabel="تعديل"
                >
                  <Ionicons name="create-outline" size={16} color={theme.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => void remove(block)}
                  accessibilityRole="button"
                  accessibilityLabel="حذف"
                >
                  <Ionicons name="trash-outline" size={16} color={theme.error} />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {blocks.length === 0 && !error && (
            <Text style={styles.emptyText}>لا توجد بلوكات بعد. ابدأ بـ«بلوك جديد».</Text>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    centered: { flex: 1, alignItems: "center", justifyContent: "center" },
    content: { padding: SPACING.md, gap: SPACING.sm, paddingTop: SCREEN_TOP_GAP },
    label: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    input: {
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.md,
      paddingVertical: 8,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      textAlign: "right",
      writingDirection: "rtl",
    },
    multiline: { minHeight: 90, textAlignVertical: "top" },
    kindRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
    kindChip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
    },
    kindChipSelected: { borderColor: theme.primary, backgroundColor: theme.selectedFill },
    kindChipText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
    },
    kindChipTextSelected: { color: theme.onSelectedFill },
    preview: {
      width: "100%",
      aspectRatio: 1275 / 718,
      borderRadius: RADIUS.md,
      backgroundColor: theme.surfaceElevated,
    },
    switchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    primaryButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 46,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    disabledButton: { opacity: 0.6 },
    bannerCard: {
      gap: 8,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    bannerHeading: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    bannerHint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    primaryText: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, color: theme.onPrimaryFill },
    ghostButton: { minHeight: 44, alignItems: "center", justifyContent: "center" },
    ghostText: { fontFamily: APP_FONT.medium, fontSize: TYPE.label, color: theme.textMuted },
    card: {
      gap: 8,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    cardHidden: { opacity: 0.55 },
    cardHead: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    cardKind: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.primary,
    },
    cardTitle: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cardActions: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    iconButton: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
    },
    errorText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.error,
      textAlign: "right",
      writingDirection: "rtl",
    },
    emptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: SPACING.md,
    },
  });
