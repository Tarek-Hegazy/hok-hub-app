// src/components/shared/ArcanaPickerModal.tsx
//
// اختيار الأركانا — شبكة صور زي «اختر معدة»: شريط فلتر بالألوان فوق، صور
// الأركانا وأسماؤها، تختار واحدة أو اتنين أو تلاتة وتخرج بزر «تم».
//
// الأركانا من جدول talents في سوبابيز (٣ ألوان × ١٠)، والصور من icon_url
// بتاعها. مفيش صور مرسومة هنا.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import PageHeader from "./PageHeader";
import ImageWithFallback from "./ImageWithFallback";
import { Talent } from "../../store/slices/talentsSlice";
import { localizedText } from "../heroes/heroData";

interface Props {
  visible: boolean;
  arcana: Talent[];
  selectedIds: string[];
  onClose: () => void;
  onToggle: (id: string) => void;
  onConfirm: () => void;
}

const COLORS: { key: string; label: string }[] = [
  { key: "red", label: "أحمر" },
  { key: "blue", label: "أزرق" },
  { key: "green", label: "أخضر" },
];

/** أرقام لاتينية بس (قرار طارق ٢٤ ديسمبر) — الاسم قديم واتساب للنقاط. */
const arabic = (value: number | string) => String(value);

export default function ArcanaPickerModal({
  visible,
  arcana,
  selectedIds,
  onClose,
  onToggle,
  onConfirm,
}: Props) {
  const { theme } = useTheme();
  // شريط الفلتر لازم يبدأ من أوله: «الكل» عند أقصى اليمين، مش متزحلق.
  const filterScrollRef = useRef<ScrollView>(null);
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [color, setColor] = useState<string | null>(null);

  const filters = useMemo(() => [{ key: null as string | null, label: "الكل" }, ...COLORS], []);

  const list = useMemo(() => {
    const sorted = [...arcana].sort((a, b) =>
      localizedText(a.name, "").localeCompare(localizedText(b.name, ""), "ar"),
    );
    return color ? sorted.filter((entry) => entry.arcana_color === color) : sorted;
  }, [arcana, color]);

  const colorOf = (id: string) =>
    arcana.find((entry) => String(entry.id) === id)?.arcana_color ?? "";

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <PageHeader
          title="اختار أركانا"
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

        <View style={styles.filterBar}>
          <ScrollView
            ref={filterScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
            onContentSizeChange={() => filterScrollRef.current?.scrollToEnd({ animated: false })}
          >
            {filters.map((entry) => {
              const active = color === entry.key;
              return (
                <TouchableOpacity
                  key={entry.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={entry.label}
                  onPress={() => setColor(entry.key)}
                  style={[styles.filterCell, active && styles.filterCellActive]}
                >
                  <Text numberOfLines={1} style={[styles.filterText, active && styles.filterTextActive]}>
                    {entry.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <FlatList
          data={list}
          keyExtractor={(entry) => String(entry.id)}
          numColumns={4}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={5}
          removeClippedSubviews
          contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 88 }]}
          columnWrapperStyle={styles.gridRow}
          renderItem={({ item }) => {
            const index = selectedIds.indexOf(String(item.id));
            const selected = index >= 0;
            return (
              <TouchableOpacity
                style={styles.cell}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={localizedText(item.name, "أركانا")}
                onPress={() => onToggle(String(item.id))}
              >
                <View style={styles.artWrap}>
                  <ImageWithFallback uri={item.icon_url} style={styles.art} />
                  {selected ? (
                    <View style={styles.orderBadge}>
                      <Text style={styles.orderText}>{arabic(index + 1)}</Text>
                    </View>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={styles.name}>
                  {localizedText(item.name, "أركانا")}
                </Text>
                {/* كل أركانا بتقول بتعمل إيه — مفيش حاجة محتاجة تتحفظ. */}
                <Text numberOfLines={2} style={styles.benefit}>
                  {localizedText(item.benefits, "")}
                </Text>
                <Text style={styles.colorTag}>
                  {COLORS.find((entry) => entry.key === colorOf(String(item.id)))?.label ?? ""}
                </Text>
              </TouchableOpacity>
            );
          }}
        />

        <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.sm }]}>
          <TouchableOpacity
            style={styles.footerButton}
            accessibilityRole="button"
            accessibilityLabel={`تم — ${arabic(selectedIds.length)} أركانا`}
            onPress={onConfirm}
          >
            <Text style={styles.footerText}>{`تم — ${arabic(selectedIds.length)} أركانا`}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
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
    artWrap: { width: 60, height: 60 },
    art: { width: 60, height: 60, borderRadius: 30 },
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
    orderText: { fontFamily: APP_FONT.bold, fontSize: 11, color: theme.onSelectedFill },
    name: {
      marginTop: 5,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 14,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    benefit: {
      marginTop: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      lineHeight: 13,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
    },
    colorTag: {
      marginTop: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      color: theme.textMuted,
      textAlign: "center",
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
