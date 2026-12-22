// src/components/shared/CustomPicker.tsx

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  TouchableWithoutFeedback,
} from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { RADIUS, BORDER } from "../../theme/layout";
import { ThemeColors } from "../../theme/theme";

export interface PickerItem {
  label: string;
  value: string | null;
}

interface Props {
  placeholder: string;
  items: PickerItem[];
  selectedValue: string | null;
  onValueChange: (value: string | null) => void;
  modalTitle?: string;
  compact?: boolean;
  /** أيقونة فلتر جنب الاسم بدل/مع السهم — لزرار التصفية. */
  showFilterIcon?: boolean;
  /** لو موجودين، بيتحطوا تحت الشيت: تأكيد + إعادة ضبط. */
  confirmLabel?: string;
  resetLabel?: string;
}

const windowHeight = Dimensions.get("window").height;

export default function CustomPicker({
  placeholder,
  items,
  selectedValue,
  onValueChange,
  modalTitle = "اختر",
  compact = false,
  showFilterIcon = false,
  confirmLabel,
  resetLabel,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme, compact), [theme, compact]);
  const [modalVisible, setModalVisible] = useState(false);

  const slideAnim = useRef(new Animated.Value(windowHeight)).current;
  const firstItem = items[0];
  const remainingItems = items.slice(1);
  useEffect(() => {
    if (modalVisible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: windowHeight,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [modalVisible, slideAnim]);

  const selectedLabel = items.find((item) => item.value === selectedValue)?.label || placeholder;

  const handleSelect = (value: string | null) => {
    onValueChange(value);
    setModalVisible(false);
  };

  return (
    <>
      <TouchableOpacity
        style={styles.pickerButton}
        onPress={() => setModalVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={`تصفية: ${selectedLabel}`}
      >
        <View style={styles.pickerButtonRight}>
          {showFilterIcon ? (
            <Ionicons name="options-outline" size={17} color={theme.primary} />
          ) : null}
          <Text style={styles.pickerButtonText}>{selectedLabel}</Text>
        </View>
        <Ionicons name="chevron-down" size={20} color={theme.primary} />
      </TouchableOpacity>

      <ToastAwareModal
        visible={modalVisible}
        transparent={true}
        animationType="none"
        onRequestClose={() => setModalVisible(false)}
        statusBarTranslucent={true}
      >
        <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
          <View style={styles.overlay}>
            <TouchableWithoutFeedback>
              <Animated.View
                style={[styles.bottomSheet, { transform: [{ translateY: slideAnim }] }]}
              >
                <SafeAreaView edges={["bottom"]}>
                  <View style={styles.handle} />
                  <Text style={styles.modalTitle}>{modalTitle}</Text>
                  {/* <FlatList
                    data={items}
                    keyExtractor={(item) => String(item.value)}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={[
                          styles.optionButton,
                          selectedValue === item.value && styles.selectedOption,
                        ]}
                        onPress={() => handleSelect(item.value)}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            selectedValue === item.value &&
                              styles.selectedOptionText,
                          ]}
                        >
                          {item.label}
                        </Text>
                        {selectedValue === item.value && (
                          <Ionicons
                            name="checkmark-circle"
                            size={20}
                            color={theme.primary}
                          />
                        )}
                      </TouchableOpacity>
                    )}
                  /> */}
                  <View style={styles.optionsContainer}>
                    {/* أول عنصر بعرض كامل */}
                    <TouchableOpacity
                      style={[
                        styles.fullWidthChip,
                        selectedValue === firstItem.value && styles.optionChipSelected,
                      ]}
                      onPress={() => handleSelect(firstItem.value)}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          selectedValue === firstItem.value && styles.selectedOptionText,
                        ]}
                      >
                        {firstItem.label}
                      </Text>

                      {/* {selectedValue === firstItem.value && (
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={theme.primary}
                        />
                      )} */}
                    </TouchableOpacity>

                    {/* باقي العناصر */}
                    <View style={styles.gridContainer}>
                      {remainingItems.map((item) => {
                        const isSelected = selectedValue === item.value;

                        return (
                          <TouchableOpacity
                            key={String(item.value)}
                            style={[styles.optionChip, isSelected && styles.optionChipSelected]}
                            onPress={() => handleSelect(item.value)}
                          >
                            <Text
                              style={[styles.optionText, isSelected && styles.selectedOptionText]}
                            >
                              {item.label}
                            </Text>

                            {isSelected && (
                              <Ionicons name="checkmark-circle" size={16} color={theme.primary} />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  {confirmLabel || resetLabel ? (
                    <View style={styles.sheetFooter}>
                      {resetLabel ? (
                        <TouchableOpacity
                          style={styles.sheetReset}
                          onPress={() => {
                            onValueChange(null);
                            setModalVisible(false);
                          }}
                          accessibilityRole="button"
                        >
                          <Text style={styles.sheetResetText}>{resetLabel}</Text>
                        </TouchableOpacity>
                      ) : null}
                      {confirmLabel ? (
                        <TouchableOpacity
                          style={styles.sheetConfirm}
                          onPress={() => setModalVisible(false)}
                          accessibilityRole="button"
                        >
                          <Text style={styles.sheetConfirmText}>{confirmLabel}</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                </SafeAreaView>
              </Animated.View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </ToastAwareModal>
    </>
  );
}

const createStyles = (theme: ThemeColors, compact: boolean) =>
  StyleSheet.create({
    pickerButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.background,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.inputBorder,
      paddingHorizontal: 12,
      height: compact ? 39 : 45,
      flex: 1,
    },
    pickerButtonRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      flex: 1,
    },
    sheetFooter: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 6,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
    },
    sheetReset: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      height: 44,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    sheetResetText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    sheetConfirm: {
      flex: 1.4,
      alignItems: "center",
      justifyContent: "center",
      height: 44,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      backgroundColor: theme.primaryFill,
    },
    sheetConfirmText: { ...TYPOGRAPHY.caption, color: theme.onPrimaryFill },
    pickerButtonText: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
    },
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: theme.backdrop,
    },
    bottomSheet: {
      backgroundColor: theme.background,
      borderTopLeftRadius: RADIUS.lg,
      borderTopRightRadius: RADIUS.lg,
      maxHeight: "50%", // لا يتجاوز نصف الشاشة
      marginBottom: 10,
    },
    handle: {
      width: 40,
      height: 4,

      borderRadius: RADIUS.pill,

      backgroundColor: theme.border,

      alignSelf: "center",

      marginTop: 10,
      marginBottom: 10,
    },
    modalTitle: {
      ...TYPOGRAPHY.modalTitle,
      color: theme.textPrimary,
      padding: 20,
      // عنوان الشيت على اليمين زي باقي التطبيق (كان من غير محاذاة → شمال).
      textAlign: "right",
      writingDirection: "rtl",
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.separator,
    },

    optionText: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
    },
    selectedOptionText: {
      color: theme.primary,
    },
    row: {
      gap: 8,
      paddingHorizontal: 12,
    },

    optionsContainer: {
      paddingHorizontal: 12,
      paddingBottom: 12,
    },

    gridContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "space-between",
    },

    fullWidthChip: {
      width: "100%",

      flexDirection: "row-reverse",

      alignItems: "center",

      justifyContent: "center",

      gap: 6,

      paddingVertical: 12,

      marginBottom: 10,

      borderWidth: BORDER.hairline,

      borderColor: theme.goldHairline,

      borderRadius: RADIUS.md,

      backgroundColor: theme.card,
    },

    optionChip: {
      width: "48%",

      flexDirection: "row-reverse",

      alignItems: "center",

      justifyContent: "center",

      gap: 6,

      paddingVertical: 12,

      marginBottom: 8,

      borderWidth: BORDER.hairline,

      borderColor: theme.goldHairline,

      borderRadius: RADIUS.md,

      backgroundColor: theme.card,
    },

    optionChipSelected: {
      borderColor: theme.primary,
      backgroundColor: theme.badgeBackground,

      borderWidth: BORDER.control,
    },
  });
