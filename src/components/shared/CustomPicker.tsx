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
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme, compact), [theme, compact]);
  const [modalVisible, setModalVisible] = useState(false);
  // عرض الزرار بيحدد لو أيقونة الفلتر تدخل مع الليبل ولا لأ: في صف فيه فلترين
  // على شاشة ٣٢٠dp مفيش مكان للأيقونة + الليبل في سطر واحد، فالأيقونة بتتشال
  // والليبل بياخد المساحة كلها (طلب طارق ٢٣ ديسمبر).
  const [buttonWidth, setButtonWidth] = useState(0);
  const showIcon = showFilterIcon && buttonWidth >= 132;
  // الليبل لازم يفضل سطر واحد من غير لفّ ومن غير قطع، حتى على ٣٢٠dp ومع
  // تكبير الخط ١.٣×. فبنقيس عرض النص الطبيعي (نسخة مخفية) وعرض المساحة
  // المتاحة، وبنصغّر الخط بالنسبة بينهم بحد أدنى ٧٨٪ — نفس الحساب صح مهما
  // كان حجم خط النظام لأنه بيأثر على القياسين بنفس النسبة.
  const [labelBoxWidth, setLabelBoxWidth] = useState(0);
  const [labelNaturalWidth, setLabelNaturalWidth] = useState(0);
  const labelFit =
    labelBoxWidth > 0 && labelNaturalWidth > labelBoxWidth
      ? Math.max(0.78, labelBoxWidth / labelNaturalWidth)
      : 1;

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
        onLayout={(event) => setButtonWidth(Math.round(event.nativeEvent.layout.width))}
        accessibilityRole="button"
        accessibilityLabel={`تصفية: ${selectedLabel}`}
      >
        {showIcon ? <Ionicons name="options-outline" size={16} color={theme.primary} /> : null}
        {/* الليبل بياخد كل المساحة الباقية في سطر واحد، والسهم لازق في أقصى
            طرف الصندوق — كده مفيش لفّ للسطر ومفيش قطع للنص. */}
        <View
          style={styles.pickerLabelBox}
          onLayout={(event) => setLabelBoxWidth(Math.round(event.nativeEvent.layout.width))}
        >
          <Text
            style={[styles.pickerButtonText, styles.pickerLabelMeasure]}
            numberOfLines={1}
            pointerEvents="none"
            onLayout={(event) =>
              setLabelNaturalWidth(Math.round(event.nativeEvent.layout.width))
            }
          >
            {selectedLabel}
          </Text>
          <Text
            style={[
              styles.pickerButtonText,
              labelFit < 1 && {
                fontSize: Math.round(TYPOGRAPHY.caption.fontSize * labelFit * 10) / 10,
              },
            ]}
            numberOfLines={1}
          >
            {selectedLabel}
          </Text>
        </View>
        <Ionicons name="chevron-down" size={18} color={theme.primary} />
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
      gap: 6,
      backgroundColor: theme.background,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.inputBorder,
      paddingHorizontal: 10,
      height: compact ? 39 : 45,
      flex: 1,
    },
    pickerLabelBox: {
      flex: 1,
      flexShrink: 1,
      overflow: "hidden",
      justifyContent: "center",
    },
    pickerButtonText: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      // النص ياخد باقي المساحة ويتحاذى يمين: يبقى لازق في أيقونة الفلتر
      // ويسيب فراغ واضح قبل سهم القايمة، وفي سطر واحد مهما ضاق الصندوق.
      textAlign: "right",
      writingDirection: "rtl",
    },
    // نسخة مخفية بنفس الستايل بتقيس عرض النص الطبيعي قبل أي تصغير.
    pickerLabelMeasure: {
      position: "absolute",
      left: 0,
      top: 0,
      opacity: 0,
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
