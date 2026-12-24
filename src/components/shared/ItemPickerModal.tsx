// src/components/shared/ItemPickerModal.tsx
//
// شاشة اختيار المعدات — نسخة واحدة لكل الشاشات اللي بتختار معدة (محاكي
// البيلد، مقارنة البيلدات، كونتر المعدات). الشكل من مرجع طارق:
//   • شريط فلتر واحد بعرض الشاشة، كل التصنيفات جنبه، والمختار عليه لون.
//   • شبكة ٤ في السطر: أيقونة دايرية، الاسم تحتها، والسعر تحت الاسم (لو
//     موجود في الداتا).
//   • الاختيار المتعدد بيعلّم على المعدة برقم ترتيبها.
//   • زرار «تم — ٢ من ٦ معدات» عايم ومثبت تحت الشاشة.
//
// ألوان المختار: primaryFill (الذهبي) مع onPrimaryFill — مش primary، لأن
// primary في اللايت بني غامق (#815820) والكتابة عليه سودة فمش بتتقري.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import PageHeader from "./PageHeader";
import ImageWithFallback from "./ImageWithFallback";
import { BuildItem, localized } from "../../lib/buildTotals";

interface Props {
  visible: boolean;
  items: BuildItem[];
  /** تصنيفات المعدات زي ما هي من الداتا. */
  categories: string[];
  /** المعدات المختارة بترتيبها (id). */
  selectedIds: string[];
  max: number;
  mode: "single" | "multi";
  title?: string;
  emptyLabel?: string;
  onClose: () => void;
  /** اختيار واحد: بترجع المعدة وبعدها الشاشة اللي فوق بتقفل. */
  onPick?: (id: string) => void;
  /** متعدد: تعليم/شيل. */
  onToggle?: (id: string) => void;
  onConfirm?: () => void;
  onRetry?: () => void;
}

/** أرقام لاتينية بس (قرار طارق ٢٤ ديسمبر) — الاسم قديم واتساب للنقاط. */
const arabic = (value: number | string) => String(value);

export default function ItemPickerModal({
  visible,
  items,
  categories,
  selectedIds,
  max,
  mode,
  title = "اختار معدة",
  emptyLabel,
  onClose,
  onPick,
  onToggle,
  onConfirm,
  onRetry,
}: Props) {
  const { theme } = useTheme();
  // شريط الفلتر لازم يبدأ من أوله: «الكل» عند أقصى اليمين، مش متزحلق.
  const filterScrollRef = useRef<ScrollView>(null);
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState<string | null>(null);

  const filters = useMemo(() => ["الكل", ...categories.filter((entry) => entry !== "الكل")], [categories]);

  // الترتيب بالأهمية مش أبجدي (قرار طارق ٢٤ ديسمبر): المعدات المتقدمة الأول،
  // ومعدات المستوى الأول/الأساسية في الآخر خالص — جوه كل فلتر كمان.
  const levelRank = (item: unknown): number => {
    const raw = String((item as { item_level?: unknown })?.item_level ?? "").toLowerCase();
    if (raw === "advanced") return 0;
    const level = Number(raw);
    if (Number.isFinite(level) && level > 0) return 5 - Math.min(4, level);
    return 2;
  };

  const list = useMemo(() => {
    const filtered = category
      ? items.filter((item) => categoriesOf(item).includes(category))
      : items;
    return [...filtered].sort((a, b) => {
      const rank = levelRank(a) - levelRank(b);
      if (rank !== 0) return rank;
      return (Number((b as { cost?: number }).cost) || 0) - (Number((a as { cost?: number }).cost) || 0);
    });
  }, [items, category]);

  const selectedCount = selectedIds.length;
  const footerLabel =
    mode === "multi"
      ? `تم — ${arabic(selectedCount)} من ${arabic(max)} معدات`
      : "تم";

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <PageHeader
          title={title}
          leading={
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="رجوع"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="chevron-forward" size={26} color={theme.primary} />
            </TouchableOpacity>
          }
        />

        {/* شريط فلتر واحد بعرض الشاشة: الأقسام جنب بعض، والمختار عليه لون. */}
        <View style={styles.filterBar}>
          <ScrollView
            ref={filterScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
            onContentSizeChange={() => filterScrollRef.current?.scrollToEnd({ animated: false })}
          >
            {filters.map((entry) => {
              const value = entry === "الكل" ? null : entry;
              const active = category === value;
              return (
                <TouchableOpacity
                  key={entry}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={entry}
                  onPress={() => setCategory(value)}
                  style={[styles.filterCell, active && styles.filterCellActive]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.filterText, active && styles.filterTextActive]}
                  >
                    {entry}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <FlatList
          data={list}
          keyExtractor={(item) => String(item.id)}
          numColumns={4}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={5}
          removeClippedSubviews
          contentContainerStyle={[
            styles.grid,
            { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 76 },
          ]}
          columnWrapperStyle={styles.gridRow}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {emptyLabel ?? (category ? "مفيش معدات في التصنيف ده" : "قايمة المعدات مش جاية")}
              </Text>
              {onRetry ? (
                <TouchableOpacity
                  onPress={onRetry}
                  accessibilityRole="button"
                  accessibilityLabel="إعادة المحاولة"
                  style={styles.retry}
                >
                  <Ionicons name="refresh-outline" size={15} color={theme.onPrimaryFill} />
                  <Text style={styles.retryText}>إعادة المحاولة</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          }
          renderItem={({ item }) => {
            const index = selectedIds.indexOf(String(item.id));
            const selected = index >= 0;
            return (
              <TouchableOpacity
                style={styles.cell}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={localized(item.name)}
                onPress={() => {
                  if (mode === "single") {
                    onPick?.(String(item.id));
                    return;
                  }
                  onToggle?.(String(item.id));
                }}
              >
                <View style={styles.artWrap}>
                  <ImageWithFallback
                    uri={item.image_url}
                    recyclingKey={String(item.id)}
                    style={styles.art}
                  />
                  {mode === "multi" && selected ? (
                    <View style={styles.orderBadge}>
                      <Text style={styles.orderText}>{arabic(index + 1)}</Text>
                    </View>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={styles.name}>
                  {localized(item.name)}
                </Text>
                {typeof item.cost === "number" && item.cost > 0 ? (
                  <Text style={styles.cost}>{item.cost}</Text>
                ) : null}
              </TouchableOpacity>
            );
          }}
        />

        <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.sm }]}>
          <TouchableOpacity
            style={styles.footerButton}
            accessibilityRole="button"
            accessibilityLabel={footerLabel}
            onPress={() => {
              if (mode === "multi") onConfirm?.();
              else onClose();
            }}
          >
            <Text style={styles.footerText}>{footerLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/** تصنيفات معدة واحدة من نفس الشكل اللي شاشة المعدات بتقراه. */
function categoriesOf(item: BuildItem): string[] {
  const raw = item.category;
  if (!Array.isArray(raw)) return [];
  return (raw as { ar?: unknown }[])
    .filter((entry) => entry && typeof entry === "object" && typeof entry.ar === "string")
    .map((entry) => String(entry.ar));
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    filterBar: {
      marginHorizontal: SPACING.md,
      marginTop: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    filterRow: {
      flexDirection: "row-reverse",
      alignItems: "stretch",
      flexGrow: 1,
      paddingHorizontal: 4,
      paddingVertical: 4,
      gap: 4,
    },
    filterCell: {
      minHeight: 32,
      flexGrow: 1,
      paddingHorizontal: SPACING.sm + 2,
      borderRadius: RADIUS.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    filterCellActive: { backgroundColor: theme.selectedFill },
    filterText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    filterTextActive: { fontFamily: APP_FONT.bold, color: theme.onSelectedFill },
    grid: { paddingHorizontal: SPACING.sm, paddingTop: SPACING.sm },
    gridRow: { flexDirection: "row-reverse" },
    cell: { flex: 1, alignItems: "center", paddingHorizontal: 2, paddingBottom: SPACING.sm + 2 },
    artWrap: { width: 56, height: 56 },
    art: { width: 56, height: 56, borderRadius: 28 },
    orderBadge: {
      position: "absolute",
      top: -4,
      right: -4,
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      paddingHorizontal: 4,
      backgroundColor: theme.selectedFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    orderText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      color: theme.onSelectedFill,
    },
    name: {
      marginTop: 5,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 14,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    cost: {
      marginTop: 2,
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.textPrimary,
      writingDirection: "ltr",
    },
    empty: { alignItems: "center", gap: SPACING.sm, paddingVertical: SPACING.xl },
    emptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    retry: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      minHeight: 40,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      backgroundColor: theme.primaryFill,
    },
    retryText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: SPACING.md,
      paddingTop: SPACING.sm,
      backgroundColor: theme.background,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
    },
    footerButton: {
      minHeight: 48,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    footerText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
  });
