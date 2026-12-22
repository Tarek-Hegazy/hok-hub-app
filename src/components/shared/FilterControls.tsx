import React, { useMemo } from "react";
import { View, TextInput, StyleSheet, TouchableOpacity, Animated } from "react-native";
import CustomPicker, { PickerItem } from "./CustomPicker";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { RADIUS, BORDER } from "../../theme/layout";

// --- 👇 التعديل هنا: إضافة كلمة 'export' 👇 ---
export interface FilterConfig {
  placeholder: string;
  items: PickerItem[];
  selectedValue: string | null;
  onValueChange: (value: string | null) => void;
  modalTitle?: string;
  /** أيقونة فلتر جنب اسم الفلتر. */
  showFilterIcon?: boolean;
  /** زرارين تحت الشيت: تأكيد + إعادة ضبط. */
  confirmLabel?: string;
  resetLabel?: string;
}

interface Props {
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  filters: FilterConfig[];

  onClear?: () => void;

  animation?: Animated.Value;

  showSearchInput?: boolean;

  alwaysVisible?: boolean;

  showClearButton?: boolean;
  compact?: boolean;
}

const SEARCH_ONLY_HEIGHT = 60;
const SEARCH_WITH_FILTERS_HEIGHT = 120;
const FILTERS_ONLY_HEIGHT = 60;

export default function FilterControls({
  searchQuery,
  setSearchQuery,
  filters,
  onClear,
  animation,
  showSearchInput = true,
  alwaysVisible = false,
  showClearButton = true,
  compact = false,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme, compact), [theme, compact]);
  const showInputClearButton = searchQuery.length > 0;
  const hasFilters = filters.length > 0;

  const targetHeight = showSearchInput
    ? hasFilters
      ? SEARCH_WITH_FILTERS_HEIGHT - (compact ? 7 : 0)
      : SEARCH_ONLY_HEIGHT
    : FILTERS_ONLY_HEIGHT;

  // ثانيًا، نستخدم الارتفاع الصحيح في الأنميشن
  // In compact mode the fixed height left a tail of empty space under the
  // filter row, so the block sizes itself to its content instead.
  const containerHeight = compact
    ? undefined
    : alwaysVisible || !animation
      ? targetHeight
      : animation.interpolate({
          inputRange: [0, 1],
          outputRange: [0, targetHeight],
          extrapolate: "clamp",
        });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          height: containerHeight,
          opacity: alwaysVisible || !animation ? 1 : animation,
        },
      ]}
    >
      {showSearchInput && (
        <View style={styles.searchContainer}>
          {/* <Ionicons
            name="search"
            size={20}
            color={theme.textSecondary}
            style={styles.searchIcon}
          /> */}
          {showInputClearButton ? (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
              style={styles.inputClearButton}
              accessibilityRole="button"
              accessibilityLabel="مسح البحث"
            >
              <Ionicons name="close-circle" size={20} color={theme.placeholder} />
            </TouchableOpacity>
          ) : (
            <Ionicons name="search" size={17} color={theme.placeholder} style={styles.searchIcon} />
          )}
          <TextInput
            style={styles.input}
            placeholder="ابحث بالاسم..."
            placeholderTextColor={theme.placeholder}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      )}
      <View style={styles.separator} />

      {hasFilters && (
        <>
          <View style={styles.separator} />

          <View style={styles.filterRow}>
            {filters.map((filter, index) => (
              <View key={index} style={styles.pickerContainer}>
                <CustomPicker
                  placeholder={filter.placeholder}
                  items={filter.items}
                  selectedValue={filter.selectedValue}
                  onValueChange={filter.onValueChange}
                  modalTitle={filter.modalTitle}
                  compact={compact}
                  showFilterIcon={filter.showFilterIcon}
                  confirmLabel={filter.confirmLabel}
                  resetLabel={filter.resetLabel}
                />
              </View>
            ))}
            {/* RTL: زر مسح الفلاتر على أقصى شمال الصف، والشرائح بتبدأ من اليمين. */}
            {showClearButton && onClear && (
              <TouchableOpacity
                onPress={onClear}
                style={styles.mainClearButton}
                accessibilityRole="button"
                accessibilityLabel="مسح الفلاتر"
              >
                <Ionicons name="close-circle-outline" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </>
      )}
    </Animated.View>
  );
}

const createStyles = (theme: ThemeColors, compact: boolean) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.navbar,
      overflow: "hidden",
    },
    searchContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.card,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      minHeight: 42,
      paddingHorizontal: 12,
      gap: 8,
      paddingVertical: 4,
      marginHorizontal: 15,
      marginTop: compact ? 5 : 12,
    },
    searchIcon: { width: 20, textAlign: "center" },
    input: {
      flex: 1,
      ...TYPOGRAPHY.body,
      fontSize: 12.5,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingVertical: compact ? 4 : 6,
    },
    inputClearButton: { width: 20, height: 20, alignItems: "center", justifyContent: "center" },
    separator: {
      height: 0,
    },
    filterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 15,
      marginTop: compact ? 6 : 10,
      paddingBottom: compact ? 2 : 10,
    },
    pickerContainer: {
      flex: 1,
      marginRight: compact ? 8 : 10,
    },
    mainClearButton: {
      backgroundColor: compact ? "transparent" : theme.background,
      borderRadius: RADIUS.sm,
      borderWidth: compact ? 0 : BORDER.hairline,
      borderColor: theme.goldHairline,
      width: compact ? 48 : undefined,
      padding: compact ? 0 : 8,
      height: compact ? 39 : 45,
      justifyContent: "center",
      alignItems: "center",
    },
  });
