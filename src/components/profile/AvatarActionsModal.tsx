// src/components/profile/AvatarActionsModal.tsx

import React, { useState, useEffect, useRef, useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, TouchableWithoutFeedback, FlatList, ActivityIndicator } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import {
  fetchAllBorderData,
  ProfileBorder,
} from "../../store/slices/bordersSlice";
import { fetchProfile } from "../../store/slices/profileSlice";
import { supabase } from "../../lib/supabaseClient";
import ConfirmationModal from "../shared/ConfirmationModal";
// import AlertModal from "../shared/AlertModal";
import AppLoader from "../shared/AppLoader";
import Toast from "react-native-toast-message";
import { getPurchaseValidationMessage } from "../../utils/purchaseValidation";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { Image } from "expo-image";
import TimeBadge from "../backgrounds/TimeBadge"; // ✨ ١. استيراد TimeBadge

// ✨✨✨ ١. أضف هذا الـ interface الجديد بالكامل ✨✨✨
interface BorderItemProps {
  item: ProfileBorder;
  isOwned: boolean;
  isActive: boolean;
  onEquip: (item: ProfileBorder) => void;
  onBuy: (item: ProfileBorder) => void;
}
// --- نهاية الإضافة ---

// --- المكون الداخلي لعرض الإطارات ---
// --- المكون الداخلي لعرض الإطارات مع البادجات ---
const BorderItem = ({
  item,
  isOwned,
  isActive,
  onEquip,
  onBuy,
}: BorderItemProps) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  return (
    <TouchableOpacity
      style={[styles.borderItemContainer, isActive && styles.activeBorder]}
      onPress={() => (isOwned ? onEquip(item) : onBuy(item))}
    >
      {/* صورة الإطار */}
      <Image
        source={{ uri: item.image_url }}
        style={styles.borderImage}
        contentFit="contain"
      />

      {/* بادجات في الأعلى */}
      <View style={styles.topRightContainer}>
        {item.is_pro && (
          <View style={styles.proBadge}>
            <Text style={styles.proBadgeText}>برو</Text>
          </View>
        )}

        {/* لو الإطار له وقت محدد */}
        {item.available_until && (
          <>
            {!isOwned && <TimeBadge endDate={item.available_until} />}
            {isOwned && (
              <View style={styles.limitedBadge}>
                <Text style={styles.proBadgeText}>محدود</Text>
              </View>
            )}
          </>
        )}

        {/* مجاني */}
        {!isOwned && item.cost === 0 && (
          <View style={styles.freeBadge}>
            <Text style={styles.freeBadgeText}>مجاني</Text>
          </View>
        )}
      </View>

      {/* بادج التفعيل */}
      {isActive && (
        <View style={styles.activeBadge}>
          <Ionicons name="checkmark-circle" size={18} color={theme.accent} />
        </View>
      )}

      {/* لو مش مملوك */}
      {!isOwned && (
        <View style={styles.lockOverlay}>
          <Ionicons name="lock-closed" size={24} color="#FFF" />
          <Text style={styles.costText}>
            {item.cost > 0 ? `${item.cost} نقطة` : "مجاني"}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// --- المودال الرئيسي ---
interface Props {
  visible: boolean;
  onClose: () => void;
  onView: () => void;
  onChange: () => void;
}

const windowHeight = Dimensions.get("window").height;

export default function AvatarActionsModal({
  visible,
  onClose,
  onView,
  onChange,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();

  // --- Data ---
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const { allBorders, ownedBorderIds, status } = useSelector(
    (state: RootState) => state.borders,
  );

  // --- State ---
  const [viewMode, setViewMode] = useState<"menu" | "borders">("menu");
  const [modalVisible, setModalVisible] = useState(visible);
  const [loadingAction, setLoadingAction] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    item?: ProfileBorder;
  }>({ visible: false });
  // const [alertModal, setAlertModal] = useState({
  //   visible: false,
  //   title: "",
  //   message: "",
  // });

  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  useEffect(() => {
    if (visible) {
      if (user) dispatch(fetchAllBorderData(user.id));
      setModalVisible(true);
      setViewMode("menu"); // ابدأ دائمًا من القائمة الرئيسية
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
      }).start(() => {
        setModalVisible(false);
      });
    }
  }, [visible]);

  const sortedBorders = useMemo(() => {
    return [...allBorders]
      .filter((item) => item.is_active || ownedBorderIds.includes(item.id))
      .sort((a, b) => {
        const aIsOwned = ownedBorderIds.includes(a.id) || a.is_free; // ◀️ هنا
        const bIsOwned = ownedBorderIds.includes(b.id) || b.is_free; // ◀️ وهنا
        if (a.id === profile?.active_border_id) return -1;
        if (b.id === profile?.active_border_id) return 1;
        if (aIsOwned && !bIsOwned) return -1;
        if (!aIsOwned && bIsOwned) return 1;
        return a.cost - b.cost;
      });
  }, [allBorders, ownedBorderIds, profile]);

  // --- Handlers ---
  const handleBuyPress = (item: ProfileBorder) => {
    const validationMessage = getPurchaseValidationMessage(item, profile);
    if (validationMessage) {
      Toast.show({ type: "error", text1: "تعذر الشراء", text2: validationMessage });
      return;
    }
    if (!isConnected) {
      Toast.show({
        type: "error",
        text1: "غير متصل",
        text2: "الشراء يتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    setConfirmModal({ visible: true, item });
  };

  const handleConfirmBuy = async () => {
    const item = confirmModal.item;
    if (!item || !user) return;
    setConfirmModal({ visible: false });
    setLoadingAction(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        {
          body: { action: "BUY_AVATAR_BORDER", payload: { borderId: item.id } },
        },
      );
      if (data?.error) throw new Error(data.error);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      await dispatch(fetchAllBorderData(user.id));
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم شراء الإطار بنجاح!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: err.message || "فشل إتمام عملية الشراء.",
      });
    } finally {
      setLoadingAction(false);
    }
  };

  const handleEquipPress = async (item: ProfileBorder) => {
    if (!isConnected) {
      Toast.show({
        type: "error",
        text1: "غير متصل",
        text2: "التفعيل يتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    if (!user) return;
    setLoadingAction(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ active_border_id: item.id })
        .eq("id", user.id);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم تفعيل الإطار بنجاح!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: err.message || "فشل تفعيل الإطار.",
      });
    } finally {
      setLoadingAction(false);
    }
  };

  const MenuContent = () => (
    <>
      <TouchableOpacity style={styles.optionButton} onPress={onView}>
        <Ionicons name="eye-outline" size={24} color={theme.textPrimary} />
        <Text style={styles.optionText}>عرض الصورة</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.optionButton} onPress={onChange}>
        <Ionicons name="image-outline" size={24} color={theme.textPrimary} />
        <Text style={styles.optionText}>تغيير الصورة</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.optionButton}
        onPress={() => setViewMode("borders")}
      >
        <Ionicons name="scan-outline" size={24} color={theme.textPrimary} />
        <Text style={styles.optionText}>تغيير الإطار</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.optionButton, { marginTop: 10 }]}
        onPress={onClose}
      >
        <Text style={[styles.optionText, { color: theme.error }]}>إلغاء</Text>
      </TouchableOpacity>
    </>
  );

  const BordersContent = () => (
    <>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => setViewMode("menu")}
      >
        <Ionicons
          name="chevron-forward-outline"
          size={24}
          color={theme.textPrimary}
        />
        <Text style={styles.title}>تغيير الإطار</Text>
      </TouchableOpacity>
      {status === "loading" && sortedBorders.length === 0 ? (
        <ActivityIndicator size="large" style={{ flex: 1 }} />
      ) : (
        <FlatList
          data={sortedBorders}
          keyExtractor={(item) => item.id}
          numColumns={4}
          contentContainerStyle={styles.gridContainer}
          renderItem={({ item }) => {
            const isOwned = ownedBorderIds.includes(item.id) || item.is_free; // ◀️ وهنا أيضًا
            return (
              <BorderItem
                item={item}
                isOwned={isOwned}
                isActive={profile?.active_border_id === item.id}
                onEquip={handleEquipPress}
                onBuy={handleBuyPress}
              />
            );
          }}
        />
      )}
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
                  styles.bottomSheet,
                  { transform: [{ translateY: slideAnim }] },
                ]}
              >
                <SafeAreaView edges={[]} style={{ flex: 1, paddingBottom: bottomSafeAreaPadding }}>
                  {viewMode === "menu" ? <MenuContent /> : <BordersContent />}
                </SafeAreaView>
              </Animated.View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </ToastAwareModal>

      <ConfirmationModal
        visible={confirmModal.visible}
        title="تأكيد الشراء"
        message={`هل تريد شراء "${confirmModal.item?.name}" مقابل ${confirmModal.item?.cost} نقطة؟`}
        onConfirm={handleConfirmBuy}
        onCancel={() => setConfirmModal({ visible: false })}
        confirmText="شراء"
      />
      {/* <AlertModal
        visible={alertModal.visible}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() =>
          setAlertModal({ visible: false, title: "", message: "" })
        }
      /> */}
      <AppLoader visible={loadingAction} mode="fullscreen" text="لحظات..." />
    </>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    bottomSheet: {
      backgroundColor: theme.background,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      padding: 10,
      paddingTop: 20,
      height: "40%",
    },
    optionButton: {
      flexDirection: "row",
      gap: 10,
      alignItems: "center",
      paddingVertical: 15,
      paddingHorizontal: 20,
    },
    optionText: { ...TYPOGRAPHY.h4, color: theme.textPrimary, marginRight: 15 },
    // Styles for Borders View
    title: {
      ...TYPOGRAPHY.modalTitle,
      fontSize: 24,
      lineHeight: 32,
      color: theme.textPrimary,
      textAlign: "center",
      marginBottom: 15,
    },
    backButton: {
      flexDirection: "row",
      gap: 10,
      alignItems: "center",
      paddingHorizontal: 10,
      marginBottom: 10,
    },
    gridContainer: { paddingHorizontal: 5 },
    borderItemContainer: {
      flex: 1 / 4,
      aspectRatio: 1,
      padding: 5,
      justifyContent: "center",
      alignItems: "center",
      position: "relative",
    },
    activeBorder: {
      backgroundColor: theme.surface,
      borderRadius: 8,
    },
    borderImage: {
      width: "90%",
      height: "90%",
    },
    lockOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.7)",
      borderRadius: 8,
      justifyContent: "center",
      alignItems: "center",
    },
    costText: {
      ...TYPOGRAPHY.caption,
      color: "#FFF",
      fontFamily: APP_FONT.bold,
      marginTop: 4,
      fontSize: 10,
    },
    topRightContainer: {
      position: "absolute",
      top: 2,
      right: 2,
      flexDirection: "row-reverse",
      zIndex: 1,
    },
    proBadge: {
      backgroundColor: theme.accent,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 4,
    },
    proBadgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
      fontSize: 8,
    },
    activeBadge: {
      position: "absolute",
      bottom: 4,
      left: 4,
      backgroundColor: "rgba(255,255,255,0.9)",
      borderRadius: 12,
      padding: 2,
      zIndex: 10,
    },
    limitedBadge: {
      backgroundColor: theme.error,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 4,
    },
    freeBadge: {
      backgroundColor: "#28a745",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 4,
    },
    freeBadgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
      fontSize: 8,
    },
  });
