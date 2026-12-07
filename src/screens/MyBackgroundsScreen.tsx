// src/screens/MyBackgroundsScreen.tsx

import React, { useMemo, useState, useLayoutEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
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
import { TYPOGRAPHY } from "../theme/typography";
import { ThemeColors } from "../theme/theme";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import AlertModal from "../components/shared/AlertModal";
import BackgroundItem from "../components/backgrounds/BackgroundItem";
import { Ionicons } from "@expo/vector-icons";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import AppLoader from "../components/shared/AppLoader";

export default function MyBackgroundsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<AppNavigationProp>();
  const isConnected = useNetworkStatus();

  // --- Header Setup ---
  useLayoutEffect(() => {
    navigation.setOptions({
      header: () => (
        <CustomHeader
          title="خلفياتي"
          canGoBack={navigation.canGoBack()}
          rightIcon="storefront-outline" // أيقونة المتجر
          onRightIconPress={() => navigation.navigate("BackgroundStore")}
        />
      ),
    });
  }, [navigation]);

  // --- Data ---
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const allBackgrounds = useSelector(
    (state: RootState) => state.backgrounds.allBackgrounds,
  );
  const ownedBackgroundIds = useSelector(
    (state: RootState) => state.backgrounds.ownedBackgroundIds,
  );

  // --- State ---
  const [loadingAction, setLoadingAction] = useState(false);
  const [equipConfirmModal, setEquipConfirmModal] = useState<{
    visible: boolean;
    item?: ProfileBackground;
  }>({ visible: false });
  const [alertModal, setAlertModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({ visible: false, title: "", message: "" });

  useFocusEffect(
    useCallback(() => {
      if (user) {
        dispatch(fetchAllBackgroundData(user.id));
      }
    }, [user, dispatch]),
  );

  const ownedItems = useMemo(() => {
    if (!profile) return [];
    return allBackgrounds
      .filter((bg) => ownedBackgroundIds.includes(bg.id) || bg.is_free)
      .sort((a, b) => {
        if (a.id === profile.active_background_id) return -1;
        if (b.id === profile.active_background_id) return 1;
        return 0;
      });
  }, [allBackgrounds, ownedBackgroundIds, profile]);

  // --- Handlers ---
  const handleEquipPress = (item: ProfileBackground) => {
    if (!isConnected) {
      setAlertModal({
        visible: true,
        title: "غير متصل",
        message: "تفعيل الخلفيات يتطلب اتصالاً بالإنترنت.",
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
      setAlertModal({
        visible: true,
        title: "نجاح",
        message: "تم تفعيل الخلفية بنجاح!",
      });
    } catch (err: any) {
      setAlertModal({
        visible: true,
        title: "خطأ",
        message: err.message || "حدث خطأ أثناء التفعيل.",
      });
    } finally {
      setLoadingAction(false);
    }
  };

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        {ownedItems.length > 0 ? (
          <View style={styles.gridContainer}>
            {ownedItems.map((item) => (
              <BackgroundItem
                key={item.id}
                item={item}
                isOwned={true}
                onEquip={() => handleEquipPress(item)}
                onBuy={() => {}}
                isActive={profile?.active_background_id === item.id}
                isPro={item.is_pro}
                onPreview={() => {}} // يمكنك ربطها لاحقًا
                onGift={() => {}} // يمكنك ربطها لاحقًا
                isConnected={isConnected}
              />
            ))}
          </View>
        ) : (
          <Text style={styles.emptyText}>
            أنت لا تمتلك أي خلفيات بعد. اذهب إلى المتجر لشراء المزيد!
          </Text>
        )}
      </ScrollView>

      <ConfirmationModal
        visible={equipConfirmModal.visible}
        title="تأكيد التفعيل"
        message="هل تريد تفعيل هذه الخلفية على بروفايلك؟"
        onConfirm={handleConfirmEquip}
        onCancel={() => setEquipConfirmModal({ visible: false })}
        confirmText="نعم"
      />
      <AlertModal
        visible={alertModal.visible}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() =>
          setAlertModal({ visible: false, title: "", message: "" })
        }
      />
      <AppLoader
        visible={loadingAction}
        mode="fullscreen"
        text="جاري التفعيل..."
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { padding: 10 },
    gridContainer: { flexDirection: "row", flexWrap: "wrap", padding: 10 },
    emptyText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
      padding: 40,
      lineHeight: 24,
    },
  });
