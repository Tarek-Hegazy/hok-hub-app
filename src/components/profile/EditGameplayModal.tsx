// src/components/profile/EditGameplayModal.tsx

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
  TouchableWithoutFeedback,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { Hero } from "../../store/slices/heroesSlice";
import GameplayEditor from "../shared/GameplayEditor"; // استيراد المكون الأساسي

const windowHeight = Dimensions.get("window").height;

interface Props {
  visible: boolean;
  onClose: () => void;
  onSave: (data: { hero: Hero; roles: string[] }) => void;
}

export default function EditGameplayModal({ visible, onClose, onSave }: Props) {
  const { theme } = useTheme();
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

  // --- إدارة الحالة الداخلية للمودال ---
  const [tempSelections, setTempSelections] = useState({
    hero: initialHero,
    roles: initialRoles,
  });
  const [modalVisible, setModalVisible] = useState(visible);
  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  // --- منطق الأنميشن وإعادة التعيين ---
  useEffect(() => {
    if (visible) {
      // إعادة تعيين الحالة إلى البيانات الأصلية في كل مرة يفتح فيها المودال
      setTempSelections({ hero: initialHero, roles: initialRoles });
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
  }, [visible, initialHero, initialRoles, slideAnim]);

  // --- دوال الأزرار ---
  const handleSavePress = () => {
    // التأكد من أن البيانات المؤقتة صالحة قبل الحفظ
    if (tempSelections.hero && tempSelections.roles.length > 0) {
      onSave(tempSelections as { hero: Hero; roles: string[] });
    } else {
      // إذا كانت البيانات غير صالحة، أغلق المودال فقط
      onClose();
    }
  };

  return (
    <Modal
      visible={modalVisible}
      transparent={true}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalContainer}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.bottomSheet,
                { transform: [{ translateY: slideAnim }] },
              ]}
            >
              <SafeAreaView edges={["bottom"]}>
                <Text style={styles.title}>تعديل معلومات اللعب</Text>

                <GameplayEditor
                  initialHero={initialHero}
                  initialRoles={initialRoles}
                  onSelectionChange={setTempSelections} // تحديث الحالة المؤقتة
                />

                <View style={styles.buttonsRow}>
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
    </Modal>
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
      backgroundColor: theme.background,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      padding: 25,
      paddingTop: 20,
    },
    title: {
      ...TYPOGRAPHY.h2,
      color: theme.textPrimary,
      marginBottom: 30,
      // textAlign: "right",
    },
    buttonsRow: {
      flexDirection: "row-reverse",
      width: "100%",
      gap: 20,
      paddingTop: 30,
    },
    confirmButton: {
      flex: 1,
      borderRadius: 4,
      paddingVertical: 12,
      backgroundColor: theme.primary,
      alignItems: "center",
    },
    confirmButtonText: {
      ...TYPOGRAPHY.h3,
      color: theme.navbar,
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
    cancelButtonText: { ...TYPOGRAPHY.h3, color: theme.textPrimary },
  });
