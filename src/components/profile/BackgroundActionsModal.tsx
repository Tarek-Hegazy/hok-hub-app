// src/components/profile/BackgroundActionsModal.tsx

import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, TouchableWithoutFeedback, FlatList, ActivityIndicator } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import {
  fetchAllBackgroundData,
  ProfileBackground,
} from "../../store/slices/backgroundsSlice";
import { fetchProfile } from "../../store/slices/profileSlice";
import { supabase } from "../../lib/supabaseClient";
import BackgroundItem from "../backgrounds/BackgroundItem";
import ConfirmationModal from "../shared/ConfirmationModal";
// import AlertModal from "../shared/AlertModal";
import AppLoader from "../shared/AppLoader";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import GiftModal from "./GiftModal";
import ImageViewerModal from "../shared/ImageViewerModal";
import Toast from "react-native-toast-message";
import { getPurchaseValidationMessage } from "../../utils/purchaseValidation";

interface Props {
  visible: boolean;
  onClose: () => void;
}
interface Recipient {
  id: string;
  username: string;
  avatar_url: string;
}

const windowHeight = Dimensions.get("window").height;

export default function BackgroundActionsModal({ visible, onClose }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();

  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const { allBackgrounds, ownedBackgroundIds, status } = useSelector(
    (state: RootState) => state.backgrounds,
  );

  // --- State for Modals & Actions ---
  const [modalVisible, setModalVisible] = useState(visible);
  const [loadingAction, setLoadingAction] = useState(false);
  const [equipConfirmModal, setEquipConfirmModal] = useState<{
    visible: boolean;
    item?: ProfileBackground;
  }>({ visible: false });
  const [buyConfirmModal, setBuyConfirmModal] = useState<{
    visible: boolean;
    item?: ProfileBackground;
  }>({ visible: false });

  const [imageViewer, setImageViewer] = useState({
    visible: false,
    url: null as string | null,
  });
  const [giftModalVisible, setGiftModalVisible] = useState(false);
  const [itemToGift, setItemToGift] = useState<ProfileBackground | null>(null);
  const [giftConfirmModal, setGiftConfirmModal] = useState<{
    visible: boolean;
    recipient?: Recipient;
  }>({ visible: false });
  const [loadingGift, setLoadingGift] = useState(false);

  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  useEffect(() => {
    if (visible) {
      if (user) dispatch(fetchAllBackgroundData(user.id));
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
  }, [visible, user, dispatch]);

  const sortedItems = useMemo(() => {
    return [...allBackgrounds]
      .filter((item) => item.is_active || ownedBackgroundIds.includes(item.id))
      .sort((a, b) => {
        const aIsOwned = ownedBackgroundIds.includes(a.id) || a.is_free;
        const bIsOwned = ownedBackgroundIds.includes(b.id) || b.is_free;
        if (a.id === profile?.active_background_id) return -1;
        if (b.id === profile?.active_background_id) return 1;
        if (aIsOwned && !bIsOwned) return -1;
        if (!aIsOwned && bIsOwned) return 1;
        if (!aIsOwned && !bIsOwned) return a.cost - b.cost;
        return 0;
      });
  }, [allBackgrounds, ownedBackgroundIds, profile]);

  // --- Action Handlers ---
  const handleEquipPress = (item: ProfileBackground) => {
    if (!isConnected) {
      Toast.show({
        type: "erroe",
        text1: "غير متصل",
        text2: "هذه الميزة تتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    setEquipConfirmModal({ visible: true, item });
  };
  const handleConfirmEquip = async () => {
    const item = equipConfirmModal.item;
    if (!user || !item) return;
    setEquipConfirmModal({ visible: false });
    setLoadingAction(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ active_background_id: item.id })
        .eq("id", user.id);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({
        type: "success",
        text1: "نجاح",
        text2: "تم تفعيل الخلفية بنجاح!",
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
  const handleBuyPress = (item: ProfileBackground) => {
    const validationMessage = getPurchaseValidationMessage(item, profile);
    if (validationMessage) {
      Toast.show({ type: "error", text1: "تعذر الشراء", text2: validationMessage });
      return;
    }
    if (!isConnected) {
      Toast.show({
        type: "erroe",
        text1: "غير متصل",
        text2: "هذه الميزة تتطلب اتصالاً بالإنترنت.",
      });

      return;
    }
    setBuyConfirmModal({ visible: true, item });
  };
  const handleConfirmBuy = async () => {
    const item = buyConfirmModal.item;
    if (!item || !user) return;
    setBuyConfirmModal({ visible: false });
    setLoadingAction(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        {
          body: {
            action: "BUY_PROFILE_BACKGROUND",
            payload: { backgroundId: item.id },
          },
        },
      );
      if (data?.error) throw new Error(data.error);
      if (error) throw error;

      await dispatch(fetchProfile({ user, lastSync: null }));
      await dispatch(fetchAllBackgroundData(user.id));
      Toast.show({
        type: "success",
        text1: "نجاح",
        text2: "تم الشراء بنجاح! يمكنك الآن تفعيلها.",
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
  const handlePreviewPress = (item: ProfileBackground) => {
    setImageViewer({ visible: true, url: item.image_url });
  };
  const handleGiftPress = (item: ProfileBackground) => {
    if (!isConnected) {
      Toast.show({
        type: "erroe",
        text1: "غير متصل",
        text2: "إرسال الهدايا يتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    if (item.is_pro && !profile?.is_premium) {
      Toast.show({
        type: "info",
        text1: "ميزة حصرية",
        text2: "إهداء العناصر المميزة متاح للأعضاء المميزين فقط.",
      });
      return;
    }
    setItemToGift(item);
    setGiftModalVisible(true);
  };
  const handleFindAndConfirmGift = async (shortId: string) => {
    setLoadingGift(true);
    try {
      const { data: recipient, error } = await supabase
        .rpc("search_user_by_short_id", { p_short_id: shortId })
        .single();
      if (error || !recipient)
        throw new Error("لم يتم العثور على مستخدم بهذا المعرف.");
      setGiftModalVisible(false);
      setGiftConfirmModal({ visible: true, recipient: recipient as Recipient });
    } catch (err: any) {
      setGiftModalVisible(false);
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: err.message,
      });
    } finally {
      setLoadingGift(false);
    }
  };
  const handleExecuteGift = async () => {
    const item = itemToGift;
    const recipient = giftConfirmModal.recipient;
    if (!item || !user || !recipient) return;
    setGiftConfirmModal({ visible: false });
    setLoadingAction(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        {
          body: {
            action: "GIFT_BACKGROUND",
            payload: { backgroundId: item.id, recipientId: recipient.id },
          },
        },
      );
      if (data?.error) throw new Error(data.error);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      await dispatch(fetchAllBackgroundData(user.id));
      Toast.show({
        type: "success",
        text1: "نجاح",
        text2: data.message || "تم إرسال الهدية بنجاح!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: err.message,
      });
    } finally {
      setLoadingAction(false);
      setItemToGift(null);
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
          <View style={styles.overlay}>
            <TouchableWithoutFeedback>
              <Animated.View
                style={[
                  styles.bottomSheet,
                  { transform: [{ translateY: slideAnim }] },
                ]}
              >
                <SafeAreaView edges={[]} style={{ flex: 1, paddingBottom: bottomSafeAreaPadding }}>
                  <Text style={styles.title}>تغيير الخلفية</Text>
                  {status === "loading" && sortedItems.length === 0 ? (
                    <ActivityIndicator size="large" style={{ flex: 1 }} />
                  ) : (
                    <FlatList
                      data={sortedItems}
                      keyExtractor={(item) => item.id}
                      numColumns={3}
                      contentContainerStyle={styles.gridContainer}
                      renderItem={({ item }) => {
                        const isOwned =
                          ownedBackgroundIds.includes(item.id) || item.is_free;
                        return (
                          <BackgroundItem
                            item={item}
                            isOwned={isOwned}
                            onEquip={handleEquipPress}
                            onBuy={handleBuyPress}
                            isActive={profile?.active_background_id === item.id}
                            isPro={item.is_pro}
                            onPreview={handlePreviewPress}
                            onGift={handleGiftPress}
                            isConnected={isConnected}
                          />
                        );
                      }}
                    />
                  )}
                </SafeAreaView>
              </Animated.View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </ToastAwareModal>

      <ConfirmationModal
        visible={buyConfirmModal.visible}
        title="تأكيد الشراء"
        message={`هل تريد شراء "${buyConfirmModal.item?.name}" مقابل ${buyConfirmModal.item?.cost} نقطة؟`}
        onConfirm={handleConfirmBuy}
        onCancel={() => setBuyConfirmModal({ visible: false })}
        confirmText="شراء"
      />
      <ConfirmationModal
        visible={equipConfirmModal.visible}
        title="تأكيد التفعيل"
        message="هل تريد تفعيل هذه الخلفية على بروفايلك؟"
        onConfirm={handleConfirmEquip}
        onCancel={() => setEquipConfirmModal({ visible: false })}
        confirmText="تفعيل"
      />
      <AppLoader visible={loadingAction} mode="fullscreen" text="لحظات..." />
      <ImageViewerModal
        visible={imageViewer.visible}
        imageUrl={imageViewer.url}
        onClose={() => setImageViewer({ visible: false, url: null })}
      />
      <GiftModal
        visible={giftModalVisible}
        loading={loadingGift}
        item={itemToGift}
        onClose={() => {
          setGiftModalVisible(false);
          setItemToGift(null);
        }}
        onSend={handleFindAndConfirmGift}
      />
      <ConfirmationModal
        visible={giftConfirmModal.visible}
        title="تأكيد إرسال الهدية"
        message={`هل أنت متأكد من إرسال هذه الهدية إلى:`}
        onConfirm={handleExecuteGift}
        onCancel={() => {
          setGiftConfirmModal({ visible: false });
          setItemToGift(null);
        }}
        confirmText="نعم، إرسال"
      >
        {/* ... عرض بيانات المستلم ... */}
      </ConfirmationModal>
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
      height: "65%",
      padding: 10,
    },
    title: {
      ...TYPOGRAPHY.modalTitle,
      fontSize: 24,
      lineHeight: 32,
      color: theme.textPrimary,
      textAlign: "center",
      marginVertical: 15,
    },
    gridContainer: { paddingHorizontal: 5 },
  });
