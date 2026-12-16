// src/components/profile/EditGameplayModal.tsx

import React, { useState, useMemo, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, TouchableWithoutFeedback, ScrollView, useWindowDimensions } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { Hero } from "../../store/slices/heroesSlice";
import GameplayEditor from "../shared/GameplayEditor"; // استيراد المكون الأساسي
import CountryPicker from "../shared/CountryPicker";
import { countryLabel } from "../../constants/countries";
import { Ionicons } from "@expo/vector-icons";

interface Props {
  visible: boolean;
  onClose: () => void;
  onSave: (data: { hero: Hero | null; roles: string[]; highestRankId: string | null; country: string | null }) => void;
}

export default function EditGameplayModal({ visible, onClose, onSave }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const sheetHeight = Math.max(
    0,
    Math.min(windowHeight * 0.82, windowHeight - insets.top - 24),
  );
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // --- سحب البيانات الأصلية من Redux ---
  const profile = useSelector((state: RootState) => state.profile.profile);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);

  // استخدام useMemo لحساب القيم الأولية مرة واحدة
  const initialHero = useMemo(
    () => allHeroes.find((h) => h.id === profile?.tags?.main_hero_id) || null,
    [allHeroes, profile],
  );
  const initialRoles = useMemo(() => profile?.tags?.roles || [], [profile]);
  const initialHighestRankId = profile?.highest_rank_id ?? null;

  // --- إدارة الحالة الداخلية للمودال ---
  const [tempSelections, setTempSelections] = useState({
    hero: initialHero,
    roles: initialRoles,
    highestRankId: initialHighestRankId,
  });
  const [tempCountry, setTempCountry] = useState<string | null>(profile?.country ?? null);
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [modalVisible, setModalVisible] = useState(visible);
  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  // --- منطق الأنميشن وإعادة التعيين ---
  useEffect(() => {
    if (visible) {
      // إعادة تعيين الحالة إلى البيانات الأصلية في كل مرة يفتح فيها المودال
      setTempSelections({ hero: initialHero, roles: initialRoles, highestRankId: initialHighestRankId });
      setTempCountry(profile?.country ?? null);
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
  }, [visible, initialHero, initialRoles, initialHighestRankId, slideAnim]);

  // --- دوال الأزرار ---
  const handleSavePress = () => {
    const countryChanged = (tempCountry ?? null) !== (profile?.country ?? null);
    // التأكد من أن البيانات المؤقتة صالحة قبل الحفظ
    if (
      (tempSelections.hero && tempSelections.roles.length > 0) ||
      tempSelections.highestRankId !== initialHighestRankId ||
      countryChanged
    ) {
      onSave({ ...tempSelections, country: tempCountry ?? null });
    } else {
      // إذا كانت البيانات غير صالحة، أغلق المودال فقط
      onClose();
    }
  };

  return (
    <>
    <ToastAwareModal
      visible={modalVisible}
      transparent={true}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.modalContainer, { paddingTop: insets.top + 12 }]}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.bottomSheet,
                { height: sheetHeight, maxHeight: sheetHeight },
                { transform: [{ translateY: slideAnim }] },
              ]}
            >
              <SafeAreaView edges={[]} style={styles.sheetContent}>
                <Text style={styles.title}>تعديل معلومات اللعب</Text>

                <ScrollView
                  style={styles.formScroll}
                  contentContainerStyle={[styles.formContent, { paddingBottom: bottomSafeAreaPadding }]}
                  showsVerticalScrollIndicator
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                >
                  <Text style={styles.sectionLabel}>الدولة</Text>
                  <TouchableOpacity style={styles.pickerField} onPress={() => setCountryPickerOpen(true)}>
                    <Text style={[styles.pickerFieldText, !tempCountry && { color: theme.textMuted }]}>
                      {tempCountry ? countryLabel(tempCountry) : "اختر الدولة"}
                    </Text>
                    <Ionicons name="chevron-down" size={18} color={theme.textSecondary} />
                  </TouchableOpacity>
                  <View style={styles.sectionDivider} />
                  <GameplayEditor
                    initialHero={initialHero}
                    initialRoles={initialRoles}
                    initialHighestRankId={initialHighestRankId}
                    onSelectionChange={setTempSelections} // تحديث الحالة المؤقتة
                  />
                </ScrollView>

                <View style={[styles.buttonsRow, { paddingBottom: bottomSafeAreaPadding }]}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={onClose}
                  >
                    <Text style={styles.cancelButtonText}>إلغاء</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.confirmButton}
                    onPress={handleSavePress}
                  >
                    <Text style={styles.confirmButtonText}>حفظ</Text>
                  </TouchableOpacity>
                </View>
              </SafeAreaView>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </ToastAwareModal>
    <CountryPicker
      visible={countryPickerOpen}
      selected={tempCountry}
      onSelect={setTempCountry}
      onClose={() => setCountryPickerOpen(false)}
      title="دولتك"
    />
    </>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    modalContainer: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    bottomSheet: {
      width: "100%",
      backgroundColor: theme.background,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      paddingHorizontal: 20,
      paddingTop: 18,
      overflow: "hidden",
    },
    sheetContent: {
      flex: 1,
      paddingBottom: 0,
    },
    title: {
      ...TYPOGRAPHY.modalTitle,
      fontSize: 24,
      lineHeight: 32,
      color: theme.textPrimary,
      marginBottom: 12,
      // textAlign: "right",
    },
    sectionLabel: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textPrimary,
      fontFamily: APP_FONT.semibold,
      textAlign: "right",
      marginBottom: 6,
    },
    pickerField: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 46,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      backgroundColor: theme.surface,
      marginBottom: 12,
    },
    pickerFieldText: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    sectionDivider: { height: 1, backgroundColor: theme.separator, marginBottom: 12 },
    formScroll: { flex: 1 },
    formContent: { paddingBottom: 8 },
    buttonsRow: {
      flexDirection: "row-reverse",
      width: "100%",
      paddingTop: 12,
      gap: 12,
    },
    confirmButton: {
      flex: 1,
      borderRadius: 4,
      paddingVertical: 12,
      backgroundColor: theme.primary,
      alignItems: "center",
    },
    confirmButtonText: {
      ...TYPOGRAPHY.button,
      color: theme.onPrimary,
      fontFamily: APP_FONT.bold,
    },
    cancelButton: {
      flex: 1,
      borderRadius: 4,
      paddingVertical: 12,
      backgroundColor: theme.surface,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.border,
    },
    cancelButtonText: { ...TYPOGRAPHY.button, color: theme.textPrimary },
  });
