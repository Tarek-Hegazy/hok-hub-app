// src/components/shared/FilterSheetButton.tsx
//
// زرار «فلترة» واحد جنب البحث، بيفتح بوتوم شيت فيه تاب لكل مجموعة فلترة
// (الأدوار / المسارات في الأبطال، الأنواع في المعدات) وكل تاب فيه «الكل»
// + خياراته. الحالة بتفضل في الشاشة زي ما هي — الكومبوننت مابيخزّنش حاجة.
//
// مقصود إنه كومبوننت جديد ومش تعديل على FilterControls: ده مستخدم في ٦ شاشات
// تانية (الفرق، قارن البيلد، كونتر تيم، فلتر التاير) ومش عايزين نغيّرها.

import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomSheet from "./BottomSheet";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS } from "../../theme/layout";

export interface FilterSheetOption {
  value: string | null;
  label: string;
}

export interface FilterSheetGroup {
  key: string;
  label: string;
  /** لازم أول خيار يكون «الكل» بقيمة null. */
  options: FilterSheetOption[];
}

interface Props {
  groups: FilterSheetGroup[];
  values: Record<string, string | null>;
  onChange: (groupKey: string, value: string | null) => void;
  /** نص الزرار — افتراضي «فلترة». */
  buttonLabel?: string;
}

export default function FilterSheetButton({
  groups,
  values,
  onChange,
  buttonLabel = "فلترة",
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [visible, setVisible] = useState(false);
  const [activeKey, setActiveKey] = useState(groups[0]?.key ?? "");

  useEffect(() => {
    if (!groups.some((group) => group.key === activeKey)) {
      setActiveKey(groups[0]?.key ?? "");
    }
  }, [groups, activeKey]);

  const activeGroup = groups.find((group) => group.key === activeKey) ?? groups[0];
  const hasMultipleGroups = groups.length > 1;

  return (
    <>
      <TouchableOpacity
        style={styles.button}
        activeOpacity={0.85}
        onPress={() => setVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={buttonLabel}
      >
        <Ionicons name="options-outline" size={16} color={theme.primary} />
        <Text style={styles.buttonText}>{buttonLabel}</Text>
      </TouchableOpacity>

      <BottomSheet visible={visible} onClose={() => setVisible(false)} maxHeightRatio={0.8}>
        {hasMultipleGroups ? (
          <View style={styles.tabs}>
            {groups.map((group) => {
              const active = group.key === activeGroup?.key;
              return (
                <TouchableOpacity
                  key={group.key}
                  style={[styles.tab, active && styles.tabActive]}
                  activeOpacity={0.85}
                  onPress={() => setActiveKey(group.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {group.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <Text style={styles.sheetTitle}>{activeGroup?.label ?? buttonLabel}</Text>
        )}

        <ScrollView style={styles.options} showsVerticalScrollIndicator={false}>
          {(activeGroup?.options ?? []).map((option) => {
            const selected = (values[activeGroup.key] ?? null) === option.value;
            return (
              <TouchableOpacity
                key={`${activeGroup.key}:${option.value ?? "all"}`}
                style={[styles.option, selected && styles.optionSelected]}
                activeOpacity={0.85}
                onPress={() => {
                  onChange(activeGroup.key, option.value);
                  setVisible(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                  {option.label}
                </Text>
                {selected ? (
                  <Ionicons name="checkmark" size={17} color={theme.onSelectedFill} />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    button: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: 14,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    buttonText: { fontFamily: APP_FONT.semibold, fontSize: 12.5, color: theme.textPrimary },
    sheetTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 14,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 10,
    },
    tabs: {
      flexDirection: "row-reverse",
      gap: 6,
      marginBottom: 12,
      padding: 4,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    tab: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
    },
    tabActive: { backgroundColor: theme.selectedFill },
    tabText: { fontFamily: APP_FONT.semibold, fontSize: 12.5, color: theme.sectionSubtitle },
    tabTextActive: { color: theme.onSelectedFill },
    options: { maxHeight: 360 },
    option: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: 12,
      borderRadius: RADIUS.chip,
      borderWidth: BORDER.hairline,
      borderColor: "transparent",
      marginBottom: 6,
    },
    optionSelected: {
      backgroundColor: theme.selectedFill,
      borderColor: theme.selectedFill,
    },
    optionText: {
      fontFamily: APP_FONT.medium,
      fontSize: 13,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    optionTextSelected: { color: theme.onSelectedFill, fontFamily: APP_FONT.semibold },
  });
