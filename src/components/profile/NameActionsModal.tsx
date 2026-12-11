// src/components/profile/NameActionsModal.tsx

import React, { useState, useEffect, useRef, useMemo } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Animated, Dimensions, TouchableWithoutFeedback } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { supabase } from "../../lib/supabaseClient";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import { fetchProfile } from "../../store/slices/profileSlice";
import {
  fetchAllColorData,
  ProfileColor,
} from "../../store/slices/colorsSlice";
import { fetchAllFontData, ProfileFont } from "../../store/slices/fontsSlice";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import ColorSelector from "./ColorSelector";
import FontSelector from "./FontSelector";
import ConfirmationModal from "../shared/ConfirmationModal";
import AppLoader from "../shared/AppLoader";
import Toast from "react-native-toast-message";
import { USERNAME_ALLOWED_PATTERN, USERNAME_MAX_LENGTH, sanitizeUsernameInput } from "../../utils/username";
import { getPurchaseValidationMessage } from "../../utils/purchaseValidation";

// --- (القواعد زي ما هي) ---
const windowHeight = Dimensions.get("window").height;

interface Props {
  visible: boolean;
  currentUsername: string;
  onSaveUsername: (newUsername: string) => void;
  onClose: () => void;
}

// --- 🔹 1. (هنا الحل) 🔹 ---
// (طلعنا المكون بره عشان يحافظ على الـ state بتاعه)
interface EditContentProps {
  theme: ThemeColors;
  styles: any; // (هياخد الستايلز جاهزة)
  currentUsername: string;
  isValidating: boolean;
  validationError: string | null;
  onClose: () => void;
  onValidate: (username: string) => void; // (هيبعت الاسم الجديد للـ parent)
  onSetViewModeMenu: () => void;
  onSetValidationError: (error: string | null) => void;
}

const EditContent = ({
  theme,
  styles,
  currentUsername,
  isValidating,
  validationError,
  onClose,
  onValidate,
  onSetViewModeMenu,
  onSetValidationError,
}: EditContentProps) => {
  // (الـ state بقى "داخلي" ومستقل)
  const [localUsername, setLocalUsername] = useState(currentUsername);

  // (ده عشان لما المودل يقفل ويفتح تاني، ياخد الاسم الجديد)
  useEffect(() => {
    setLocalUsername(currentUsername);
  }, [currentUsername]);

  return (
    <>
      <TouchableOpacity style={styles.backButton} onPress={onSetViewModeMenu}>
        <Ionicons
          name="arrow-forward-outline"
          size={24}
          color={theme.textPrimary}
        />
        <Text style={styles.modalTitle}>تغيير اسم المستخدم</Text>
      </TouchableOpacity>

      <TextInput
        style={[styles.input, validationError && styles.errorInput]}
        value={localUsername} // (بيقرأ من الـ state الداخلي)
        onChangeText={(text) => {
          const sanitizedText = sanitizeUsernameInput(text);
          if (sanitizedText.length > USERNAME_MAX_LENGTH) {
            setLocalUsername(sanitizedText.slice(0, USERNAME_MAX_LENGTH));
            onSetValidationError(`الحد الأقصى ${USERNAME_MAX_LENGTH} حرف`);
          } else {
            setLocalUsername(sanitizedText);
            if (validationError) onSetValidationError(null);
          }
        }}
        placeholder="اسم المستخدم الجديد"
        placeholderTextColor={theme.textSecondary}
        autoCapitalize="none"
        autoFocus={true} // (بيفتح الكيبورد)
      />

      {validationError && (
        <Text style={styles.errorText}>{validationError}</Text>
      )}
      <View style={styles.buttonsRow}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onClose}
          disabled={isValidating}
        >
          <Text style={styles.cancelButtonText}>إلغاء</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.confirmButton}
          onPress={() => onValidate(localUsername)} // (بيبعت الاسم الداخلي)
          disabled={isValidating}
        >
          {isValidating ? (
            <ActivityIndicator color={theme.navbar} />
          ) : (
            <Text style={styles.confirmButtonText}>حفظ</Text>
          )}
        </TouchableOpacity>
      </View>
    </>
  );
};
// --- 🔹 (نهاية المكون المنفصل) 🔹 ---

// --- (المودل الرئيسي) ---
export default function NameActionsModal({
  visible,
  currentUsername,
  onSaveUsername,
  onClose,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();

  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);

  // --- State (زي ما هي) ---
  const [viewMode, setViewMode] = useState<
    "menu" | "edit" | "colors" | "fonts"
  >("menu");
  const [modalVisible, setModalVisible] = useState(visible);

  // (شيلنا الـ state بتاع username من هنا)

  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    item?: ProfileColor | ProfileFont;
  }>({ visible: false });

  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  useEffect(() => {
    if (visible) {
      if (user) {
        dispatch(fetchAllColorData(user.id));
        dispatch(fetchAllFontData(user.id));
      }
      setModalVisible(true);
      setValidationError(null);
      setViewMode("menu");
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
  }, [visible, currentUsername]); // (currentUsername لسه هنا عشان يمرره لـ EditContent)

  // --- Handlers ---

  // (الدالة دي بقت بتاخد الاسم من "الابن")
  const handleValidation = async (usernameToValidate: string) => {
    const cleanedUsername = usernameToValidate.trim();

    if (!USERNAME_ALLOWED_PATTERN.test(cleanedUsername)) {
      setValidationError("يحتوي على حروف غير مسموحة (فقط A-Z, _, ومسافة)");
      return;
    }
    if (cleanedUsername.length < 3) {
      setValidationError("اسم المستخدم يجب أن يكون 3 أحرف على الأقل.");
      return;
    }
    if (cleanedUsername.length > USERNAME_MAX_LENGTH) {
      setValidationError(
        `اسم المستخدم يجب أن يكون ${USERNAME_MAX_LENGTH} حرف كحد أقصى.`,
      );
      return;
    }

    if (cleanedUsername.toLowerCase() === currentUsername.toLowerCase()) {
      onClose();
      return;
    }

    setIsValidating(true);
    setValidationError(null);
    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        {
          body: {
            action: "CHECK_USERNAME",
            payload: { newUsername: cleanedUsername.toLowerCase() },
          },
        },
      );
      if (data.error) {
        setValidationError(data.error);
      } else {
        onSaveUsername(cleanedUsername);
      }
    } catch (err: any) {
      setValidationError(err.message);
    } finally {
      setIsValidating(false);
    }
  };

  // (باقي الدوال زي ما هي 100%)
  const handleGoTo = (mode: "edit" | "colors" | "fonts") => {
    if (!isConnected) {
      Toast.show({
        type: "error",
        text1: "غير متصل",
        text2: "هذه الميزة تتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    setViewMode(mode);
  };

  const handleEquipItem = async (
    item: ProfileColor | ProfileFont,
    type: "color" | "font",
  ) => {
    if (!user || !isConnected) return;
    setLoadingAction(true);
    let updateData = {};
    if (type === "color") updateData = { active_color_id: item.id };
    if (type === "font") updateData = { active_font_id: item.id };

    try {
      const { error } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("id", user.id);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({
        type: "success",
        text1: "نجاح",
        text2: `تم تفعيل الـ ${type === "color" ? "لون" : "خط"} بنجاح!`,
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: err.message,
      });
    } finally {
      setLoadingAction(false);
    }
  };

  const handleBuyItem = (item: ProfileColor | ProfileFont) => {
    const validationMessage = getPurchaseValidationMessage(item, profile);
    if (validationMessage) {
      Toast.show({ type: "error", text1: "تعذر الشراء", text2: validationMessage });
      return;
    }
    setConfirmModal({ visible: true, item });
  };

  const handleConfirmBuy = async () => {
    const item = confirmModal.item;
    if (!item || !user) return;
    setConfirmModal({ visible: false });
    setLoadingAction(true);

    const isColor = "colors" in item;
    const action = isColor ? "BUY_NAME_COLOR" : "BUY_NAME_FONT";
    const payload = isColor ? { colorId: item.id } : { fontId: item.id };

    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        { body: { action, payload } },
      );
      if (data?.error) throw new Error(data.error);
      if (error) throw error;

      await dispatch(fetchProfile({ user, lastSync: null }));

      if (isColor) {
        await dispatch(fetchAllColorData(user.id));
      } else {
        await dispatch(fetchAllFontData(user.id));
      }
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم الشراء بنجاح!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: err.message,
      });
    } finally {
      setLoadingAction(false);
    }
  };

  // --- (المكونات الداخلية) ---

  // (MenuContent زي ما هو)
  const MenuContent = () => (
    <>
      <Text style={styles.modalTitle}>تعديل الاسم</Text>
      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => handleGoTo("edit")}
      >
        <Ionicons name="pencil-outline" size={24} color={theme.textPrimary} />
        <Text style={styles.optionText}>تغيير اسم المستخدم</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => handleGoTo("colors")}
      >
        <Ionicons
          name="color-palette-outline"
          size={24}
          color={theme.textPrimary}
        />
        <Text style={styles.optionText}>تغيير لون الاسم</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => handleGoTo("fonts")}
      >
        <Ionicons name="text-outline" size={24} color={theme.textPrimary} />
        <Text style={styles.optionText}>تغيير خط الاسم</Text>
      </TouchableOpacity>
    </>
  );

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
          <View style={styles.overlay}>
            <TouchableWithoutFeedback>
              <Animated.View
                style={[
                  styles.modalView,
                  { transform: [{ translateY: slideAnim }] },
                ]}
              >
                <SafeAreaView edges={[]} style={{ flex: 1, paddingBottom: bottomSafeAreaPadding }}>
                  {viewMode === "menu" && <MenuContent />}

                  {/* --- 🔹 (هنا التعديل) 🔹 --- */}
                  {viewMode === "edit" && (
                    <EditContent
                      theme={theme}
                      styles={styles}
                      currentUsername={currentUsername}
                      isValidating={isValidating}
                      validationError={validationError}
                      onClose={onClose}
                      onValidate={handleValidation}
                      onSetViewModeMenu={() => setViewMode("menu")}
                      onSetValidationError={setValidationError}
                    />
                  )}
                  {/* --- -------------------- --- */}

                  {viewMode === "colors" && (
                    <ColorSelector
                      onBack={() => setViewMode("menu")}
                      onBuyColor={handleBuyItem}
                      onEquipColor={(item) => handleEquipItem(item, "color")}
                    />
                  )}
                  {viewMode === "fonts" && (
                    <FontSelector
                      onBack={() => setViewMode("menu")}
                      onBuyFont={handleBuyItem}
                      onEquipFont={(item) => handleEquipItem(item, "font")}
                    />
                  )}
                </SafeAreaView>
              </Animated.View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </ToastAwareModal>

      {/* (المودل بتاع الفلوس زي ما هو) */}
      <ConfirmationModal
        visible={confirmModal.visible}
        title={`تأكيد شراء ${
          "colors" in (confirmModal.item || {}) ? "اللون" : "الخط"
        }`}
        message={`هل تريد شراء "${confirmModal.item?.name}" مقابل ${confirmModal.item?.cost} نقطة؟`}
        onConfirm={handleConfirmBuy}
        onCancel={() => setConfirmModal({ visible: false })}
        confirmText="شراء"
      />
      <AppLoader visible={loadingAction} mode="fullscreen" text="لحظات..." />
    </>
  );
}

// (الستايلز زي ما هي بالظبط)
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    modalView: {
      backgroundColor: theme.background,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      padding: 25,
      paddingTop: 20,
      height: "50%",
    },
    modalTitle: {
      ...TYPOGRAPHY.modalTitle,
      fontSize: 24,
      lineHeight: 32,
      color: theme.textPrimary,
      // textAlign: "right",
      marginBottom: 20,
    },
    input: {
      ...TYPOGRAPHY.h3,
      width: "100%",
      height: 50,
      backgroundColor: theme.background,
      borderRadius: 4,
      paddingHorizontal: 15,
      // textAlign: "right",
      color: theme.textPrimary,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 5,
    },
    errorInput: { borderColor: theme.error },
    errorText: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      alignSelf: "flex-end",
      marginBottom: 15,
      marginRight: 5,
    },
    buttonsRow: {
      flexDirection: "row",
      width: "100%",
      gap: 20,
      justifyContent: "space-between",
      marginTop: 10,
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
    cancelButtonText: { ...TYPOGRAPHY.button, color: theme.textPrimary },
    optionButton: {
      flexDirection: "row",
      gap: 10,
      alignItems: "center",
      paddingVertical: 15,
    },
    optionText: { ...TYPOGRAPHY.h4, color: theme.textPrimary, marginRight: 15 },
    disabledOption: { opacity: 0.5 },
    disabledText: { color: theme.textSecondary },
    backButton: {
      flexDirection: "row-reverse",
      gap: 10,
      alignItems: "center",
      marginBottom: 15,
    },
  });
