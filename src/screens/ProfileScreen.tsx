// src/screens/ProfileScreen.tsx

import React, { useState, useMemo, useEffect, useRef } from "react";
import { View, ScrollView, StyleSheet } from "react-native";
import { useSelector, useDispatch } from "react-redux";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import { RootState, AppDispatch } from "../store/store";
import { signOut } from "../services/authService";
import { ThemeColors } from "../theme/theme";
import { Hero } from "../store/slices/heroesSlice";
import { fetchProfile } from "../store/slices/profileSlice";
import { useAvatarUploader } from "../hooks/useAvatarUploader";
import { supabase } from "../lib/supabaseClient";

// استيراد المكونات
import UserProfileHeader from "../components/profile/UserProfileHeader";
import GuestProfileHeader from "../components/profile/GuestProfileHeader";
import ProfileMenuList from "../components/profile/ProfileMenuList";
import ProfileAuthActions from "../components/profile/ProfileAuthActions";
import NameActionsModal from "../components/profile/NameActionsModal";
import EditGameplayModal from "../components/profile/EditGameplayModal";
import AvatarActionsModal from "../components/profile/AvatarActionsModal";
import ImageViewerModal from "../components/shared/ImageViewerModal";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import BackgroundActionsModal from "../components/profile/BackgroundActionsModal";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import { useNetworkStatus } from "../hooks/useNetworkStatus"; // ٢
import { fetchAllColorData, ProfileColor } from "../store/slices/colorsSlice"; // ✨ استيراد
import AppLoader from "../components/shared/AppLoader";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import ProfileStatsCard from "../components/profile/ProfileStatsCard";

const USERNAME_CHANGE_COST = 500;

export default function ProfileScreen() {
  const navigation = useNavigation<AppNavigationProp>(); // ✨ أضف هذا السطر هنا
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus(); // ٣
  // --- Data from Redux ---
  const { session } = useSelector((state: RootState) => state.auth);
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  // استقبل الحالة الجديدة من الـ hook
  const { isUploading, isPickerOpening, pickAndUploadAvatar } =
    useAvatarUploader();
  // --- State for Modals ---
  const [isAvatarModalVisible, setAvatarModalVisible] = useState(false);
  const [isUsernameModalVisible, setUsernameModalVisible] = useState(false);
  const [isGameplayModalVisible, setGameplayModalVisible] = useState(false);
  const [imageViewer, setImageViewer] = useState({
    visible: false,
    url: null as string | null,
  });
  const [isConfirmVisible, setConfirmVisible] = useState(false);

  const [isBackgroundModalVisible, setBackgroundModalVisible] = useState(false);

  // --- State for Logic ---
  const [loading, setLoading] = useState(false);
  const [newUsername, setNewUsername] = useState("");

  // ✨✨✨ أضف هذا الـ hook بالكامل ✨✨✨
  // هذا الـ ref سيخزن "المستوى القديم" للمقارنة
  const previousLevelRef = useRef<number | undefined>(profile?.level);

  useEffect(() => {
    // نتأكد أن البروفايل موجود وأن المستوى الجديد أكبر من القديم
    if (
      profile &&
      previousLevelRef.current !== undefined &&
      profile.level > previousLevelRef.current
    ) {
      console.log(
        `🎉 LEVEL UP! From ${previousLevelRef.current} to ${profile.level}`,
      );

      // ✨✨✨ هذا هو التعديل ✨✨✨
      // بدلاً من فتح مودال، سنعرض "Toast" أنيق
      Toast.show({
        type: "success", // نوع التنبيه (أخضر)
        text1: `🎉 تهانينا! 🎉`,
        text2: `لقد وصلت إلى المستوى ${profile.level}! استمر في التقدم!`,
      });
    }

    // في كل مرة يتم تحديث البروفايل، قم بتخزين المستوى الحالي كـ "قديم"
    previousLevelRef.current = profile?.level;
  }, [profile]); // سيعمل هذا الـ hook في كل مرة يتغير فيها كائن البروفايل

  const [usernameConfirm, setUsernameConfirm] = useState({
    visible: false,
    newName: "",
  });
  const [colorConfirm, setColorConfirm] = useState<{
    visible: boolean;
    item?: ProfileColor;
  }>({ visible: false });
  // const { pickAndUploadAvatar } = useAvatarUploader();

  // --- Handlers for Header Actions ---
  const handleAvatarPress = () => setAvatarModalVisible(true);
  const handleUsernamePress = () => setUsernameModalVisible(true);
  const handleSettingsPress = () => {
    // ✨ أضف حارس الإنترنت هنا ✨
    if (!isConnected) {
      Toast.show({
        type: "erroe",
        text1: "غير متصل",
        text2: "هذه الميزة تتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    setGameplayModalVisible(true);
  };

  // --- Handlers for Avatar Actions Modal ---
  const handleViewAvatar = () => {
    setAvatarModalVisible(false);
    setImageViewer({ visible: true, url: profile?.avatar_url ?? null });
  };
  const handleChangeAvatar = async () => {
    setAvatarModalVisible(false);
    // ✨ أضف حارس الإنترنت هنا ✨
    if (!isConnected) {
      Toast.show({
        type: "erroe",
        text1: "غير متصل",
        text2: "تغيير الصورة يتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    const result = await pickAndUploadAvatar();
    if (result.success) {
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم تحديث الصورة الشخصية!",
      });
    } else if (result.error) {
      Toast.show({
        type: "error",
        text1: "خطأ",
        text2: result.error,
      });
    }
  };
  // const handleChangeBorder = () => {
  //   setAvatarModalVisible(false);
  //   // ✨ أضف حارس الإنترنت هنا ✨
  //   if (!isConnected) {
  //     setAlertInfo({
  //       visible: true,
  //       title: "غير متصل",
  //       message: "هذه الميزة تتطلب اتصالاً بالإنترنت.",
  //     });
  //     return;
  //   }
  //   // TODO: Navigate to Border Store
  //   console.log("Navigate to Border Store");
  // };

  // --- Handlers for Username Change ---

  const handleCopyId = () => {
    if (profile?.short_id) {
      Clipboard.setStringAsync(profile.short_id);
      Toast.show({
        type: "success",
        text1: "تم النسخ!",
        text2: `تم نسخ ID المستخدم بنجاح.`,
      });
    }
  };

  // const handleSaveUsername = (name: string) => {
  //   setUsernameModalVisible(false);
  //   setUsernameConfirm({ visible: true, newName: name });
  // };
  const handleSaveUsername = (name: string) => {
    setUsernameModalVisible(false); // 1. اقفل مودل تغيير الاسم
    setNewUsername(name); // 2. (الأهم) خزّن الاسم الجديد في الـ state
    setConfirmVisible(true); // 3. (الأهم) افتح المودل بتاع "تأكيد الخصم"
  };

  // const handleBuyColor = (item: ProfileColor) => {
  //   setColorConfirm({ visible: true, item });
  // };

  // const handleEquipColor = async (item: ProfileColor) => {
  //   if (!user || !isConnected) return;
  //   setLoading(true);
  //   try {
  //     const { error } = await supabase
  //       .from("profiles")
  //       .update({ active_color_id: item.id })
  //       .eq("id", user.id);
  //     if (error) throw error;
  //     await dispatch(fetchProfile({ user, lastSync: null }));

  //     Toast.show({
  //       type: "success",
  //       text1: "نجاح",
  //       text2: "تم تفعيل اللون بنجاح!",
  //     });
  //   } catch (err: any) {
  //     Toast.show({
  //       type: "error",
  //       text1: "حدث خطأ",
  //       text2: err.message || "فشل تفعيل اللون.",
  //     });
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  const handleConfirmColorBuy = async () => {
    const item = colorConfirm.item;
    if (!item || !user) return;
    setColorConfirm({ visible: false });
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        { body: { action: "BUY_NAME_COLOR", payload: { colorId: item.id } } },
      );
      if (data?.error) throw new Error(data.error);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      await dispatch(fetchAllColorData(user.id));
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم شراء اللون بنجاح!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: err.message || "فشل شراء اللون.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmUsernameChange = async () => {
    if (!user) return;
    setConfirmVisible(false);
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        {
          body: { action: "UPDATE_USERNAME", payload: { newUsername } },
        },
      );
      if (data.error) throw new Error(data.error);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم تغيير الاسم بنجاح!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: err.message || "فشل تغيير الاسم.",
      });
    } finally {
      setLoading(false);
    }
  };

  // --- Handler for Gameplay Info Change ---
  const handleSaveGameplay = async (data: { hero: Hero | null; roles: string[]; highestRankId: string | null }) => {
    if (!user || !profile) return;
    setGameplayModalVisible(false);
    setLoading(true);
    try {
      const newTags = {
        ...profile.tags,
        ...(data.hero ? { main_hero_id: data.hero.id } : {}),
        ...(data.roles.length ? { roles: data.roles } : {}),
        highest_rank_id: data.highestRankId,
      };
      const { error } = await supabase
        .from("profiles")
        .update({ tags: newTags, highest_rank_id: data.highestRankId })
        .eq("id", user.id);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم تحديث معلومات اللعب!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: err.message || "فشل تحدث معلومات اللعب.",
      });
    } finally {
      setLoading(false);
    }
  };

  // ✨ أضف هذه الدوال الجديدة ✨
  const handleBackgroundPress = () => setBackgroundModalVisible(true);

  // --- Sign Out ---
  // --- 🔹 3. الكود الكامل للدالة 🔹 ---
  const handleSignOut = async () => {
    console.log("Logging out...");
    try {
      // 1. كلم Supabase
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }

      console.log("Logged out from Supabase.");

      // 2. (الأهم) نضف الـ Redux
      // dispatch(clearProfile());
      // dispatch(clearOffers());
      // (ضيف أي Slices تانية محتاجة تتنضف)

      console.log("Redux state cleared.");

      // 3. (اختياري) وديه لصفحة اللوجن
      // (لو إنت عامل الـ Auth flow صح، التطبيق المفروض
      // هيعمل ده لوحده لأنه هيلاقي البروفايل بقى null)
      // navigation.navigate('Login');
    } catch (error: any) {
      console.error("Error signing out:", error.message);
      // (اعرض توست لليوزر إن الخروج فشل)
      Toast.show({
        type: "error",
        text1: "فشل تسجيل الخروج",
        text2: error.message,
      });
    }
  };

  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]}>
      <View style={styles.container}>
        {session && profile ? (
          <UserProfileHeader
            profile={profile}
            theme={theme}
            onAvatarPress={handleAvatarPress}
            onUsernamePress={handleUsernamePress}
            onTagsPress={() => {}}
            onSettingsPress={handleSettingsPress} // ✨ سنضيف هذا الـ prop
            onBackgroundPress={handleBackgroundPress} // ✨ مرر الدالة الجديدة هنا
            onCopyId={handleCopyId} // ✨ مرر الدالة الجديدة
          />
        ) : (
          <GuestProfileHeader theme={theme} />
        )}
        {profile && <ProfileStatsCard profile={profile} />}

        <ScrollView showsVerticalScrollIndicator={false}>
          <ProfileMenuList theme={theme} />
          <ProfileAuthActions
            isLoggedIn={!!session}
            onSignOut={handleSignOut}
            loading={loading}
            theme={theme}
          />
        </ScrollView>
      </View>

      {/* --- All Modals Rendered Here --- */}
      {profile && (
        <>
          <AvatarActionsModal
            visible={isAvatarModalVisible}
            onClose={() => setAvatarModalVisible(false)}
            onView={handleViewAvatar}
            onChange={handleChangeAvatar}
          />
          {/* ✨✨✨ أضف المودال الجديد هنا ✨✨✨ */}
          <BackgroundActionsModal
            visible={isBackgroundModalVisible}
            onClose={() => setBackgroundModalVisible(false)}
          />
          <NameActionsModal
            visible={isUsernameModalVisible}
            currentUsername={profile.username}
            onSaveUsername={handleSaveUsername}
            onClose={() => setUsernameModalVisible(false)}
          />
          <EditGameplayModal
            visible={isGameplayModalVisible}
            onClose={() => setGameplayModalVisible(false)}
            onSave={handleSaveGameplay}
          />
          <ImageViewerModal
            visible={imageViewer.visible}
            imageUrl={imageViewer.url}
            onClose={() => setImageViewer({ visible: false, url: null })}
          />
          <ConfirmationModal
            visible={isConfirmVisible}
            title="تأكيد تغيير الاسم"
            message={`سيتم خصم ${USERNAME_CHANGE_COST} نقطة. هل أنت متأكد؟`}
            onConfirm={handleConfirmUsernameChange}
            onCancel={() => setConfirmVisible(false)}
          />
          <ConfirmationModal
            visible={colorConfirm.visible}
            title="تأكيد شراء اللون"
            message={`هل تريد شراء "${colorConfirm.item?.name}" مقابل ${colorConfirm.item?.cost} نقطة؟`}
            onConfirm={handleConfirmColorBuy}
            onCancel={() => setColorConfirm({ visible: false })}
            confirmText="شراء"
          />
          {/* ✨✨✨ أضف هذا المودال الجديد هنا ✨✨✨ */}
        </>
      )}
      <AppLoader
        visible={loading || isUploading || isPickerOpening}
        mode="fullscreen"
        text={isPickerOpening ? "جاري فتح المعرض..." : "جاري تنفيذ طلبك..."}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
  });
