// src/components/shared/HeroPickerModal.tsx
//
// اختيار البطل — شبكة صور بنفس روح شاشة اختيار المعدات: شريط فلتر فوق
// (المسارات)، صور الأبطال جنب بعض، ودوسة واحدة على البطل تختاره وتقفل.
//
// المسارات من نفس مصدر بيانات اللاعب (heroMatchups.COUNTER_LANES)، فالشريط
// بيتكلم بنفس أسماء المسارات اللي في باقي التطبيق.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import HeroName from "../heroes/HeroName";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import PageHeader from "./PageHeader";
import ImageWithFallback from "./ImageWithFallback";
import { Hero } from "../../store/slices/heroesSlice";
import { COUNTER_LANES, heroLane, heroName } from "../../lib/heroMatchups";

interface Props {
  visible: boolean;
  heroes: Hero[];
  selectedId: string | null;
  onClose: () => void;
  onPick: (heroId: string) => void;
}

export default function HeroPickerModal({ visible, heroes, selectedId, onClose, onPick }: Props) {
  const { theme } = useTheme();
  // شريط الفلتر لازم يبدأ من أوله: «الكل» عند أقصى اليمين، مش متزحلق.
  const filterScrollRef = useRef<ScrollView>(null);
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [lane, setLane] = useState<string | null>(null);

  const filters = useMemo(() => ["الكل", ...COUNTER_LANES.map((entry) => entry.key)], []);

  const list = useMemo(() => {
    const sorted = [...heroes].sort((a, b) => heroName(a).localeCompare(heroName(b), "ar"));
    return lane ? sorted.filter((hero) => heroLane(hero) === lane) : sorted;
  }, [heroes, lane]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <PageHeader
          title="اختار بطل"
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
              const value = entry === "الكل" ? null : entry;
              const active = lane === value;
              const label = entry === "الكل" ? entry : (COUNTER_LANES.find((l) => l.key === entry)?.label ?? entry);
              return (
                <TouchableOpacity
                  key={entry}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={label}
                  onPress={() => setLane(value)}
                  style={[styles.filterCell, active && styles.filterCellActive]}
                >
                  <Text numberOfLines={1} style={[styles.filterText, active && styles.filterTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <FlatList
          data={list}
          keyExtractor={(hero) => String(hero.id)}
          numColumns={4}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={5}
          removeClippedSubviews
          contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + SPACING.xl }]}
          columnWrapperStyle={styles.gridRow}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>مفيش أبطال في المسار ده.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const active = String(item.id) === selectedId;
            return (
              <TouchableOpacity
                style={styles.cell}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={heroName(item)}
                onPress={() => {
                  onPick(String(item.id));
                  onClose();
                }}
              >
                <View style={[styles.artWrap, active && styles.artWrapActive]}>
                  <ImageWithFallback uri={item.image_url} style={styles.art} />
                </View>
                <HeroName
                  hero={item}
                  style={[styles.name, active && styles.nameActive]}
                  enStyle={styles.nameEn}
                  stacked
                  numberOfLines={1}
                />
              </TouchableOpacity>
            );
          }}
        />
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
    artWrap: {
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
    },
    artWrapActive: { borderWidth: BORDER.control, borderColor: theme.primary },
    art: { width: "100%", height: "100%" },
    nameEn: { fontSize: 9 },
    name: {
      marginTop: 5,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 14,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    nameActive: { fontFamily: APP_FONT.bold, color: theme.textPrimary },
    empty: { alignItems: "center", paddingVertical: SPACING.xl },
    emptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });
