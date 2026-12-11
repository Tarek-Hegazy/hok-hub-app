// src/components/shared/PaymentMethodModal.tsx

import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, TouchableWithoutFeedback, FlatList } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
// 🔹 (عدل المسار لو مختلف)
import ImageWithFallback from "./ImageWithFallback"; // 🔹 إضافة
import { PaymentOption } from "../../store/slices/paymentOptionsSlice"; // 🔹 إضافة
import { ThemeColors } from "../../theme/theme";

interface Props {
  visible: boolean;
  options: PaymentOption[];
  selectedIds: string[];
  onClose: () => void;
  onSelectionChange: (ids: string[]) => void;
}

const windowHeight = Dimensions.get("window").height;

export default function PaymentMethodModal({
  visible,
  options,
  selectedIds,
  onClose,
  onSelectionChange,
}: Props) {
  const { theme } = useTheme();
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();
  const styles = createStyles(theme);
  const [modalVisible, setModalVisible] = useState(visible);
  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  useEffect(() => {
    if (visible) {
      setModalVisible(true);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: windowHeight,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setModalVisible(false);
      });
    }
  }, [visible]);

  // 🔹 دالة اختيار/إلغاء اختيار
  const toggleSelection = (id: string) => {
    const isSelected = selectedIds.includes(id);
    if (isSelected) {
      onSelectionChange(selectedIds.filter((currentId) => currentId !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  };

  // 🔹 مكون الكارت الداخلي
  const renderItem = ({ item }: { item: PaymentOption }) => {
    const isSelected = selectedIds.includes(item.id);
    return (
      <TouchableOpacity
        style={[styles.card, isSelected && styles.selectedCard]}
        onPress={() => toggleSelection(item.id)}
      >
        <ImageWithFallback
          uri={item.icon_url}
          style={styles.cardIcon}
          contentFit="contain"
        />
        <Text
          style={[styles.cardName, isSelected && styles.selectedCardName]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <ToastAwareModal
      visible={modalVisible}
      transparent={true}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.container}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.modalView,
                { transform: [{ translateY: slideAnim }] },
              ]}
            >
              <SafeAreaView edges={[]} style={{ paddingBottom: bottomSafeAreaPadding }}>
                {/* 🔹 --- المحتوى الجديد --- 🔹 */}
                <Text style={styles.title}>اختر طرق الدفع</Text>
                <Text style={styles.subtitle}>
                  حدد طرق الدفع التي تقبلها في عرضك.
                </Text>

                <FlatList
                  data={options}
                  renderItem={renderItem}
                  keyExtractor={(item) => item.id}
                  numColumns={3} // 🔹 (هنخليهم 3 في كل صف)
                  style={styles.listContainer}
                  ListEmptyComponent={
                    <Text style={styles.subtitle}>
                      لا توجد طرق دفع متاحة...
                    </Text>
                  }
                />

                {/* 🔹 زرار إغلاق (زي بتاعك) 🔹 */}
                <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
                  <Text style={styles.buttonText}>إغلاق</Text>
                </TouchableOpacity>
                {/* 🔹 --- نهاية المحتوى الجديد --- 🔹 */}
              </SafeAreaView>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </ToastAwareModal>
  );
}

// 🔹 (الستايلز مأخوذة من الـ GiftModal مع إضافات)
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    modalView: {
      backgroundColor: theme.background,
      borderTopLeftRadius: 12,
      borderTopRightRadius: 12,
      padding: 25,
      paddingTop: 20,
    },
    title: {
      ...TYPOGRAPHY.modalTitle,
      color: theme.textPrimary,
      textAlign: "right", // 🔹
      marginBottom: 8,
    },
    subtitle: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "right", // 🔹
      marginBottom: 20,
    },
    listContainer: {
      maxHeight: 250, // 🔹 (عشان لو كتير مياخدش الشاشة كلها)
      marginBottom: 20,
    },
    // --- 🔹 ستايلز الكروت 🔹 ---
    card: {
      flex: 1,
      backgroundColor: theme.surface,
      borderRadius: 8,
      padding: 10,
      margin: 5,
      alignItems: "center",
      justifyContent: "center",
      height: 90,
      borderWidth: 1,
      borderColor: theme.border,
    },
    selectedCard: {
      borderColor: theme.primary, // 🔹
      borderWidth: 2,
    },
    cardIcon: {
      width: 40, // (مربع 40)
      height: 40, // (مربع 40)
      marginBottom: 8,
      borderRadius: 8, // (حدود دائرية خفيفة)
      overflow: "hidden", // (عشان يقص الصورة)
    },
    cardName: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      fontSize: 12,
      textAlign: "center",
    },
    selectedCardName: {
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
    },
    // --- 🔹 ستايل زرار الإغلاق 🔹 ---
    cancelButton: {
      borderRadius: 4,
      paddingVertical: 12,
      backgroundColor: theme.surface,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.border,
      marginTop: 10,
    },
    buttonText: { ...TYPOGRAPHY.button, color: theme.textPrimary },
  });
