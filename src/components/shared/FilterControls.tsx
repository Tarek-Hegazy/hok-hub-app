import React, { useMemo } from "react";
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from "react-native";
import CustomPicker, { PickerItem } from "./CustomPicker";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { MIN_TOUCH_TARGET } from "../../theme/layout";

// --- 👇 التعديل هنا: إضافة كلمة 'export' 👇 ---
export interface FilterConfig {
  placeholder: string;
  items: PickerItem[];
  selectedValue: string | null;
  onValueChange: (value: string | null) => void;
  modalTitle?: string;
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
      ? SEARCH_WITH_FILTERS_HEIGHT - (compact ? 12 : 0)
      : SEARCH_ONLY_HEIGHT
    : FILTERS_ONLY_HEIGHT;

  // ثانيًا، نستخدم الارتفاع الصحيح في الأنميشن
  const containerHeight =
    alwaysVisible || !animation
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
          <TextInput
            style={styles.input}
            placeholder="ابحث بالاسم..."
            placeholderTextColor={theme.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {showInputClearButton ? (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
              style={styles.inputClearButton}
            >
              <Ionicons
                name="close-circle"
                size={20}
                color={theme.textSecondary}
              />
            </TouchableOpacity>
          ) : (
            <Ionicons
              name="search"
              size={20}
              color={theme.textSecondary}
              style={styles.searchIcon}
            />
          )}
        </View>
      )}
      <View style={styles.separator} />

      {hasFilters && (
        <>
          <View style={styles.separator} />

          <View style={styles.filterRow}>
            {showClearButton && onClear && (
              <TouchableOpacity
                onPress={onClear}
                style={styles.mainClearButton}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={20}
                  color={theme.textSecondary}
                />
              </TouchableOpacity>
            )}

            {filters.map((filter, index) => (
              <View key={index} style={styles.pickerContainer}>
                <CustomPicker
                  placeholder={filter.placeholder}
                  items={filter.items}
                  selectedValue={filter.selectedValue}
                  onValueChange={filter.onValueChange}
                  modalTitle={filter.modalTitle}
                  compact={compact}
                />
              </View>
            ))}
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
      backgroundColor: theme.background,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
      minHeight: 48,
      paddingHorizontal: 10,
      paddingVertical: 4,
      marginHorizontal: 15,
      marginTop: compact ? 5 : 7,
    },
    searchIcon: {
      marginLeft: 10,
    },
    input: {
      flex: 1,
      ...TYPOGRAPHY.body,
      fontSize: 14,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingVertical: compact ? 4 : 6,
    },
    inputClearButton: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" },
    separator: {
      height: 0,
    },
    filterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 15,
      marginTop: compact ? 6 : 10,
      paddingBottom: compact ? 6 : 10,
    },
    pickerContainer: {
      flex: 1,
      marginRight: compact ? 8 : 10,
    },
    mainClearButton: {
      backgroundColor: compact ? "transparent" : theme.background,
      borderRadius: 4,
      borderWidth: compact ? 0 : 1,
      borderColor: theme.border,
      width: compact ? 48 : undefined,
      padding: compact ? 0 : 8,
      height: compact ? 48 : 45,
      justifyContent: "center",
      alignItems: "center",
    },
  });
