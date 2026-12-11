// src/screens/BackgroundStoreScreen.tsx

import React, {
  useEffect,
  useMemo,
  useState,
  useLayoutEffect,
  useCallback,
  useRef,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Animated,
} from "react-native";
import { useSelector, useDispatch } from "react-redux";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import { AppDispatch, RootState } from "../store/store";
import { useTheme } from "../context/ThemeContext";
import {
  fetchAllBackgroundData,
  ProfileBackground,
} from "../store/slices/backgroundsSlice";
import { supabase } from "../lib/supabaseClient";
import { fetchProfile } from "../store/slices/profileSlice";
import ScreenContainer from "../components/shared/ScreenContainer";
import CustomHeader from "../components/shared/CustomHeader";
import FilterControls, {
  FilterConfig,
} from "../components/shared/FilterControls";
import { TYPOGRAPHY } from "../theme/typography";
import { ThemeColors } from "../theme/theme";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import AlertModal from "../components/shared/AlertModal";
import StoreBackgroundsTab from "../components/backgrounds/StoreBackgroundsTab";
import ImageViewerModal from "../components/shared/ImageViewerModal";
import GiftModal from "../components/profile/GiftModal";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import AppLoader from "../components/shared/AppLoader";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { getPurchaseValidationMessage } from "../utils/purchaseValidation";

const FILTERS = [
  { key: "all", label: "الكل" },
  { key: "regular", label: "العادي" },
  { key: "free", label: "مجاناً" },
  { key: "pro", label: "برو" },
  { key: "limited", label: "محدود" },
];

interface Recipient {
  id: string;
  username: string;
  avatar_url: string;
}

export default function BackgroundStoreScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<AppNavigationProp>();
  const isConnected = useNetworkStatus();

  // --- State للفلترة والأنميشن ---
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const filterAnimation = useRef(new Animated.Value(0)).current;

  // --- Header Setup ---
  useLayoutEffect(() => {
    navigation.setOptions({
      header: () => (
        <CustomHeader
          title="متجر الخلفيات"
          canGoBack={navigation.canGoBack()}
          showSearch={true}
          isSearchActive={filtersVisible}
          onSearchPress={() => setFiltersVisible(!filtersVisible)}
        />
      ),
    });
  }, [navigation, filtersVisible]);

  useEffect(() => {
    Animated.timing(filterAnimation, {
      toValue: filtersVisible ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [filtersVisible]);

  // --- Data & State ---
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const allBackgrounds = useSelector(
    (state: RootState) => state.backgrounds.allBackgrounds,
  );
  const ownedBackgroundIds = useSelector(
    (state: RootState) => state.backgrounds.ownedBackgroundIds,
  );
  const status = useSelector((state: RootState) => state.backgrounds.status);

  const [loadingAction, setLoadingAction] = useState(false);
  const [buyConfirmModal, setBuyConfirmModal] = useState<{
    visible: boolean;
    item?: ProfileBackground;
  }>({ visible: false });
  const [alertModal, setAlertModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({ visible: false, title: "", message: "" });
  const [imageViewer, setImageViewer] = useState<{
    visible: boolean;
    url: string | null;
  }>({ visible: false, url: null });
  const [giftModalVisible, setGiftModalVisible] = useState(false);
  const [itemToGift, setItemToGift] = useState<ProfileBackground | null>(null);
  const [giftConfirmModal, setGiftConfirmModal] = useState<{
    visible: boolean;
    recipient?: Recipient;
  }>({ visible: false });
  const [loadingGift, setLoadingGift] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        dispatch(fetchAllBackgroundData(user.id));
      }
    }, [user, dispatch]),
  );

  // --- Data Processing (Store Only) ---
  const unowned = useMemo(() => {
    let items = allBackgrounds.filter(
      (bg) =>
        !ownedBackgroundIds.includes(bg.id) && !bg.is_free && bg.is_active,
    );
    switch (activeFilter) {
      case "regular":
        return items.filter(
          (item) =>
            item.cost > 0 && !item.is_pro && item.available_until === null,
        );
      case "free":
        return items.filter((item) => item.cost === 0);
      case "pro":
        return items.filter((item) => item.is_pro);
      case "limited":
        return items.filter((item) => item.available_until !== null);
      default:
        return items.sort((a, b) => a.cost - b.cost);
    }
  }, [allBackgrounds, ownedBackgroundIds, activeFilter]);

  // --- Handlers ---
  const handleBuyPress = (item: ProfileBackground) => {
    const validationMessage = getPurchaseValidationMessage(item, profile);
    if (validationMessage) {
      setAlertModal({ visible: true, title: "تعذر الشراء", message: validationMessage });
      return;
    }
    if (!isConnected) {
      setAlertModal({
        visible: true,
        title: "غير متصل",
        message: "الشراء يتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    // ✨✨✨ هذا هو الحل: حارس للتأكد من وجود البروفايل ✨✨✨
    if (!profile) {
      // يمكنك إضافة تنبيه هنا إذا أردت، أو تجاهله
      console.log("بيانات البروفايل لم يتم تحميلها بعد، الرجاء الانتظار.");
      return; // أوقف العملية إذا لم تكن البيانات جاهزة
    }
    // --- نهاية الحارس ---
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
      await dispatch(fetchAllBackgroundData(user.id));
      await dispatch(fetchProfile({ user, lastSync: null }));
      setAlertModal({
        visible: true,
        title: "نجاح",
        message: "تم شراء الخلفية بنجاح!",
      });
    } catch (err: any) {
      setAlertModal({
        visible: true,
        title: "خطأ",
        message: err.message || "حدث خطأ أثناء الشراء.",
      });
    } finally {
      setLoadingAction(false);
    }
  };
  const handlePreviewPress = (item: ProfileBackground) =>
    setImageViewer({ visible: true, url: item.image_url });
  const handleGiftPress = (item: ProfileBackground) => {
    if (!isConnected) {
      setAlertModal({
        visible: true,
        title: "غير متصل",
        message: "إرسال الهدايا يتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    if (item.is_pro && !profile?.is_premium) {
      setAlertModal({
        visible: true,
        title: "ميزة حصرية",
        message: "إهداء العناصر المميزة متاح للأعضاء المميزين فقط.",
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
      setAlertModal({ visible: true, title: "خطأ", message: err.message });
    } finally {
      setLoadingGift(false);
    }
  };
  const handleExecuteGift = async () => {
    const item = itemToGift; // ✨ 2. نقرأ الآن من الذاكرة المخصصة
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
      setAlertModal({
        visible: true,
        title: "نجاح",
        message: data.message || "تم إرسال الهدية بنجاح!",
      });
    } catch (err: any) {
      setAlertModal({ visible: true, title: "خطأ", message: err.message });
    } finally {
      setLoadingAction(false);
      setItemToGift(null); // ✨ تنظيف الذاكرة بعد انتهاء العملية
    }
  };

  const filterConfigs: FilterConfig[] = [
    {
      placeholder: "الكل",
      items: FILTERS.map((f) => ({ label: f.label, value: f.key })),
      selectedValue: activeFilter,
      onValueChange: (value: string | null) => setActiveFilter(value || "all"),
      modalTitle: "فلترة حسب",
    },
  ];

  if (
    (status === "loading" || status === "idle") &&
    allBackgrounds.length === 0
  ) {
    return (
      <ScreenContainer edges={["left", "right", "bottom"]}>
        <AppLoader
          visible={true}
          mode="fullscreen"
          text="جاري تحميل المتجر..."
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <FilterControls
        searchQuery=""
        setSearchQuery={() => {}}
        filters={filterConfigs}
        onClear={() => setActiveFilter("all")}
        animation={filterAnimation}
        showSearchInput={false}
      />

      {/* ✨ الآن نعرض تبويب المتجر مباشرةً */}
      <StoreBackgroundsTab
        unowned={unowned}
        onBuy={handleBuyPress}
        onPreview={handlePreviewPress}
        onGift={handleGiftPress}
        isConnected={isConnected}
        theme={theme}
      />

      {/* --- Modals --- */}
      <ConfirmationModal
        visible={buyConfirmModal.visible}
        title="تأكيد الشراء"
        message={`هل تريد شراء هذه الخلفية مقابل ${buyConfirmModal.item?.cost} نقطة؟`}
        onConfirm={handleConfirmBuy}
        onCancel={() => setBuyConfirmModal({ visible: false })}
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
        confirmText=" إرسال"
      >
        <View style={styles.recipientPreview}>
          <ImageWithFallback
            uri={giftConfirmModal.recipient?.avatar_url}
            style={styles.recipientAvatar}
          />
          <Text style={styles.recipientName}>
            {giftConfirmModal.recipient?.username}
          </Text>
        </View>
      </ConfirmationModal>
      <AlertModal
        visible={alertModal.visible}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() =>
          setAlertModal({ visible: false, title: "", message: "" })
        }
      />
      <ImageViewerModal
        visible={imageViewer.visible}
        imageUrl={imageViewer.url}
        onClose={() => setImageViewer({ visible: false, url: null })}
      />
      <AppLoader
        visible={loadingAction}
        mode="fullscreen"
        text="جاري تنفيذ طلبك..."
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    recipientPreview: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.background,
      borderRadius: 8,
      padding: 10,
      width: "100%",
      marginBottom: 15,
    },
    recipientAvatar: { width: 50, height: 50, borderRadius: 25 },
    recipientName: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
      marginRight: 15,
    },
  });
