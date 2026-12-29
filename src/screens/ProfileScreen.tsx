// src/screens/ProfileScreen.tsx

import React, { useState, useMemo, useEffect } from "react";
import { userErrorMessage } from "../lib/userMessages";
import { View, Text, ScrollView, StyleSheet, Platform, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector, useDispatch } from "react-redux";
import ScreenContainer from "../components/shared/ScreenContainer";
import { StatusBar } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { RootState, AppDispatch } from "../store/store";
import { TAB_BAR_HEIGHT } from "../theme/layout";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { Hero } from "../store/slices/heroesSlice";
import { fetchProfile, Profile } from "../store/slices/profileSlice";
import { useAvatarUploader } from "../hooks/useAvatarUploader";
import { supabase } from "../lib/supabaseClient";
import { signOut } from "../services/authService";

// استيراد المكونات
import UserProfileHeader from "../components/profile/UserProfileHeader";
import ProfileStats from "../components/profile/ProfileStats";
import ProfileMenuList from "../components/profile/ProfileMenuList";
import NameActionsModal from "../components/profile/NameActionsModal";
import EditGameplayModal from "../components/profile/EditGameplayModal";
import AvatarActionsModal from "../components/profile/AvatarActionsModal";
import ImageViewerModal from "../components/shared/ImageViewerModal";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import BackgroundActionsModal from "../components/profile/BackgroundActionsModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import { useNetworkStatus } from "../hooks/useNetworkStatus"; // ٢
import AppLoader from "../components/shared/AppLoader";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import {
  sanitizeUsernameInput,
  USERNAME_ALLOWED_PATTERN,
  USERNAME_MAX_LENGTH,
} from "../utils/username";
import { GAMEPLAY_ROLE_OPTIONS } from "../components/shared/GameplayEditor";
import { fetchRanks } from "../store/slices/ranksSlice";
import {
  clearStorageCache,
  formatBytes,
  measureStorage,
  type StorageBreakdown,
} from "../lib/storageMaintenance";

// A guest renders the same screen as a signed-in user, with placeholder values
// in place of the account's own. One layout, two data states.
const GUEST_PROFILE: Profile = {
  id: "guest",
  updated_at: null,
  username: "زائر",
  avatar_url: null,
  background_url: null,
  age: null,
  gender: null,
  is_verified: false,
  is_premium: false,
  account_type: null,
  tags: null,
  short_id: null,
  active_background_id: null,
  active_color_id: null,
  active_font_id: null,
  active_border_id: null,
  highest_rank_id: null,
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>(); // ✨ أضف هذا السطر هنا
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus(); // ٣
  // --- Data from Redux ---
  const { session } = useSelector((state: RootState) => state.auth);
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const ranks = useSelector((state: RootState) => state.ranks.items);
  const ranksStatus = useSelector((state: RootState) => state.ranks.status);

  useEffect(() => {
    if (ranksStatus === "idle") void dispatch(fetchRanks());
  }, [dispatch, ranksStatus]);
  // استقبل الحالة الجديدة من الـ hook
  const { isUploading, isPickerOpening, pickAndUploadAvatar } = useAvatarUploader();
  // --- State for Modals ---
  const [isAvatarModalVisible, setAvatarModalVisible] = useState(false);
  const [signOutConfirmVisible, setSignOutConfirmVisible] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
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

  // const { pickAndUploadAvatar } = useAvatarUploader();

  // --- Handlers for Header Actions ---
  const handleAvatarPress = () => setAvatarModalVisible(true);
  const handleUsernamePress = () => setUsernameModalVisible(true);
  const handleSettingsPress = () => {
    // ✨ أضف حارس الإنترنت هنا ✨
    if (!isConnected) {
      Toast.show({
        type: "error",
        text1: "غير متصل",
        text2: "هذه الميزة تتطلب اتصالاً بالإنترنت.",
      });
      return;
    }
    navigation.navigate("AccountSettings");
  };

  // --- Handlers for Avatar Actions Modal ---
  const handleViewAvatar = () => {
    setAvatarModalVisible(false);
    setImageViewer({ visible: true, url: profile?.avatar_url ?? null });
  };
  const handleChangeAvatar = async () => {
    setAvatarModalVisible(false);
    // ✨ أضف حارس الإنترنت هنا ✨
    if (Platform.OS !== "web" && !isConnected) {
      Toast.show({
        type: "error",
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
        text2: userErrorMessage(result.error),
      });
    }
  };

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
    setConfirmVisible(true);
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
  //   } catch (err) {
  //     Toast.show({
  //       type: "error",
  //       text1: "حدث خطأ",
  //       text2: err.message || "فشل تفعيل اللون.",
  //     });
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  const handleConfirmUsernameChange = async () => {
    if (!user) return;
    const username = sanitizeUsernameInput(newUsername).trim().slice(0, USERNAME_MAX_LENGTH);
    if (username.length < 3 || !USERNAME_ALLOWED_PATTERN.test(username)) {
      Toast.show({
        type: "error",
        text1: "اسم غير صالح",
        text2: `استخدم 3 إلى ${USERNAME_MAX_LENGTH} حرفًا أو رقمًا أو شرطة سفلية.`,
      });
      return;
    }
    setConfirmVisible(false);
    setLoading(true);
    try {
      const { data: matchingProfiles, error: lookupError } = await supabase
        .from("community_author_profiles")
        .select("id")
        .ilike("username", username)
        .neq("id", user.id);
      if (lookupError) throw lookupError;
      if (matchingProfiles?.length) {
        Toast.show({ type: "error", text1: "الاسم مستخدم بالفعل", text2: "اختر اسم مستخدم آخر." });
        return;
      }
      const { error } = await supabase.rpc("change_username", { p_new_username: username });
      if (error) {
        if (error.message?.includes("USERNAME_COOLDOWN")) {
          Toast.show({ type: "error", text1: "ما زال مبكرًا", text2: "تغيير الاسم كل 14 يوم." });
          return;
        }
        if (error.message?.includes("USERNAME_TAKEN")) {
          Toast.show({
            type: "error",
            text1: "الاسم مستخدم بالفعل",
            text2: "اختر اسم مستخدم آخر.",
          });
          return;
        }
        throw error;
      }
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم تغيير الاسم بنجاح!",
      });
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: userErrorMessage(err, "فشل تغيير الاسم."),
      });
    } finally {
      setLoading(false);
    }
  };

  // --- Handler for Gameplay Info Change ---
  const handleSaveGameplay = async (data: {
    hero: Hero | null;
    roles: string[];
    highestRankId: string | null;
  }) => {
    if (!user || !profile) return;
    const heroId = data.hero
      ? (allHeroes.find((hero) => String(hero.id) === String(data.hero?.id))?.id ?? null)
      : null;
    if (data.hero && !heroId) return;
    const roles = [...new Set(data.roles)]
      .filter((role) => GAMEPLAY_ROLE_OPTIONS.includes(role))
      .slice(0, 2);
    const rank = data.highestRankId
      ? ranks.find((item) => item.id === data.highestRankId || item.rank_key === data.highestRankId)
      : null;
    if (data.highestRankId && !rank) return;
    setGameplayModalVisible(false);
    setLoading(true);
    try {
      const newTags = {
        ...profile.tags,
        ...(heroId ? { main_hero_id: heroId } : {}),
        roles,
        highest_rank_id: rank?.id ?? null,
      };
      const { error } = await supabase
        .from("profiles")
        .update({ tags: newTags, highest_rank_id: rank?.id ?? null })
        .eq("id", user.id);
      if (error) throw error;
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({
        type: "success",
        text1: "تم بنجاح",
        text2: "تم تحديث معلومات اللعب!",
      });
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: userErrorMessage(err, "فشل تحدث معلومات اللعب."),
      });
    } finally {
      setLoading(false);
    }
  };

  // ✨ أضف هذه الدوال الجديدة ✨
  const handleBackgroundPress = () => setBackgroundModalVisible(true);

  // --- Sign Out ---
  const confirmSignOut = async () => {
    setSignOutConfirmVisible(false);
    setSigningOut(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1600));
      // 1. كلم Supabase
      // signOut بيطفي الجلسة وبيفكّ توكن الإشعارات، وبيعرض رسالة الخطأ بنفسه.
      await signOut();

      // 2. (الأهم) نضف الـ Redux
      // dispatch(clearProfile());
      // dispatch(clearOffers());
      // (ضيف أي Slices تانية محتاجة تتنضف)

      // 3. (اختياري) وديه لصفحة اللوجن
      // (لو إنت عامل الـ Auth flow صح، التطبيق المفروض
      // هيعمل ده لوحده لأنه هيلاقي البروفايل بقى null)
      // navigation.navigate('Login');
    } catch {
      Toast.show({
        type: "error",
        text1: "فشل تسجيل الخروج",
        text2: "تعذر تسجيل الخروج. حاول مرة أخرى.",
      });
    } finally {
      setSigningOut(false);
    }
  };

  // قسم «مساحة التخزين»: بيقيس الصور والداتا والمؤقت/اليتيم، وبيسمح بمسح
  // اللي آمن للمسح بس — الكاش الشغال والداتا المخزنة مابيتلمسوش.
  const [storage, setStorage] = useState<StorageBreakdown | null>(null);
  const [lastFreed, setLastFreed] = useState<number | null>(null);
  const [cleaning, setCleaning] = useState(false);
  const [profileTab, setProfileTab] = useState<"profile" | "storage">("profile");

  // الكاش بيتحمّل للمسجل والزائر، فالقسم متاح للاتنين.
  useEffect(() => {
    void measureStorage()
      .then(setStorage)
      .catch(() => undefined);
  }, []);

  const handleCleanStorage = async () => {
    if (cleaning) return;
    setCleaning(true);
    try {
      const { after, freedBytes } = await clearStorageCache();
      setStorage(after);
      setLastFreed(freedBytes);
      Toast.show({
        type: "success",
        text1: "تم التنظيف",
        text2: `اتمسح ${formatBytes(freedBytes)}، فاضل ${formatBytes(after.cacheBytes)}.`,
      });
    } catch {
      Toast.show({ type: "error", text1: "التنظيف ماحصلش", text2: "حاول مرة أخرى." });
    } finally {
      setCleaning(false);
    }
  };

  const safeBytes = (storage?.orphanBytes ?? 0) + (storage?.tempBytes ?? 0);
  const storageTotal = (storage?.imagesBytes ?? 0) + (storage?.dataBytes ?? 0) + safeBytes;

  return (
    <ScreenContainer withImage={false} edges={["top", "bottom", "left", "right"]}>
      {/* أيقونات الستاتس بار حسب الثيم — كانت أبيض على اللايت فمش باينة. */}
      <StatusBar
        translucent={false}
        backgroundColor={theme.background}
        barStyle={mode === "dark" ? "light-content" : "dark-content"}
      />
      <View style={styles.container}>
        <UserProfileHeader
          profile={profile ?? GUEST_PROFILE}
          theme={theme}
          editable={!!(session && profile)}
          onAvatarPress={profile ? handleAvatarPress : () => {}}
          onUsernamePress={profile ? handleUsernamePress : () => {}}
          onTagsPress={() => {}}
          onSettingsPress={handleSettingsPress}
          onBackgroundPress={handleBackgroundPress}
          onCopyId={profile ? handleCopyId : () => {}}
          onSignIn={session ? undefined : () => navigation.navigate("Auth")}
        />

        <ScrollView
          style={styles.lowerContent}
          contentContainerStyle={[
            styles.lowerContentInner,
            // آخر صف لازم يطلع كامل فوق التاب بار + هامش بصري.
            { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* تبويبات البروفايل: «الملف» و«مساحة التخزين» — الاتنين متاحين
              للمسجل والزائر، لأن الكاش بيتحمّل للاتنين.
              على الويب مابنعرضهاش: قياس الملفات هناك مش متاح (الصور في
              service worker)، فكانت هتطلع أصفار مضللة. */}
          {Platform.OS === "web" ? null : (
            <View style={styles.tabBar}>
              {(
                [
                  { key: "profile", label: "الملف" },
                  { key: "storage", label: "مساحة التخزين" },
                ] as const
              ).map((item) => {
                const active = profileTab === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={item.label}
                    onPress={() => setProfileTab(item.key)}
                    style={[styles.tabItem, active ? styles.tabItemActive : null]}
                  >
                    <Text style={[styles.tabText, active ? styles.tabTextActive : null]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {profileTab === "storage" && Platform.OS !== "web" ? (
            <View style={styles.storageCard}>
              <View style={styles.storageRow}>
                <Text style={styles.storageLabel}>صور</Text>
                <Text style={styles.storageValue}>{formatBytes(storage?.imagesBytes ?? 0)}</Text>
              </View>
              <View style={styles.storageRow}>
                <Text style={styles.storageLabel}>داتا</Text>
                <Text style={styles.storageValue}>{formatBytes(storage?.dataBytes ?? 0)}</Text>
              </View>
              <View style={styles.storageRow}>
                <Text style={styles.storageLabel}>مؤقت ويتيم</Text>
                <Text style={styles.storageValue}>{formatBytes(safeBytes)}</Text>
              </View>
              <View style={styles.storageRow}>
                <Text style={styles.storageLabel}>الإجمالي</Text>
                <Text style={styles.storageValue}>{formatBytes(storageTotal)}</Text>
              </View>
              {lastFreed != null ? (
                <View style={styles.storageRow}>
                  <Text style={styles.storageLabel}>اتمسح آخر مرة</Text>
                  <Text style={styles.storageValue}>{formatBytes(lastFreed)}</Text>
                </View>
              ) : null}
              <View style={styles.safeBlock}>
                <Text style={styles.safeTitle}>{`آمن للمسح: ${formatBytes(safeBytes)}`}</Text>
                <Text style={styles.safeHint}>
                  ملفات ملهاش لزمة أو مكررة أو مؤقتة. الصور المخزنة والداتا مش داخلة هنا.
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="تنظيف"
                  disabled={cleaning}
                  onPress={() => void handleCleanStorage()}
                  style={styles.cleanButton}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.primary} />
                  <Text style={styles.cleanText}>{cleaning ? "بيتمسح…" : "تنظيف"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.profileTopBlock}>
                <ProfileStats profile={profile ?? GUEST_PROFILE} theme={theme} />
                <View style={styles.sectionHead}>
                  <View style={styles.sectionHeadRight}>
                    <View style={styles.sectionRule} />
                    <View>
                      <Text style={styles.sectionTitle}>إعدادات الحساب</Text>
                      <Text style={styles.sectionSub}>المظهر والتفضيلات</Text>
                    </View>
                  </View>
                </View>
              </View>
              <ProfileMenuList theme={theme} />
            </>
          )}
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
            usernameChangedAt={profile.username_changed_at}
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
            message="هل تريد حفظ اسم المستخدم الجديد؟"
            onConfirm={handleConfirmUsernameChange}
            onCancel={() => setConfirmVisible(false)}
          />
          {/* ✨✨✨ أضف هذا المودال الجديد هنا ✨✨✨ */}
        </>
      )}
      <AppLoader
        visible={loading || isUploading || isPickerOpening}
        mode="fullscreen"
        text={isPickerOpening ? "جاري فتح المعرض..." : "جاري تنفيذ طلبك..."}
      />
      <ConfirmationModal
        visible={signOutConfirmVisible}
        title="تسجيل الخروج"
        message="هل تريد تسجيل الخروج من حسابك؟"
        confirmText="تأكيد"
        cancelText="إلغاء"
        onConfirm={confirmSignOut}
        onCancel={() => setSignOutConfirmVisible(false)}
      />
      <AppLoader visible={signingOut} mode="fullscreen" text="جاري تسجيل الخروج..." />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    // مسافة واضحة بين صف الاسم وصف البادجات التلاتة.
    profileTopBlock: { paddingHorizontal: 15, paddingTop: 14 },
    sectionHead: {
      // row-reverse مش row: التطبيق LTR على مستوى النظام (I18nManager مقفول)،
      // فـ"row" بتبدأ من الشمال وكانت بتخلي عنوان «إعدادات الحساب» وتحته
      // ملتصقين بالشمال. أول عنصر تحت row-reverse بيقعد على اليمين.
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      marginTop: 10,
      marginBottom: 6,
    },
    sectionHeadRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    sectionRule: { width: 3, height: 34, borderRadius: 2, backgroundColor: theme.primary },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 17,
      lineHeight: 24,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    sectionSub: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12.5,
      lineHeight: 19,
      color: theme.sectionSubtitle,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: -1,
    },
    tabBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginHorizontal: 15,
      marginTop: 12,
      marginBottom: 4,
    },
    tabItem: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 9,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    tabItemActive: { backgroundColor: theme.primary + "18", borderColor: theme.primary },
    tabText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    tabTextActive: { color: theme.primary, fontFamily: APP_FONT.bold },
    storageCard: {
      marginTop: 10,
      marginHorizontal: 15,
      marginBottom: 8,
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    storageRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 6,
    },
    storageLabel: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13.5,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    storageValue: {
      fontFamily: APP_FONT.bold,
      fontSize: 13.5,
      color: theme.textMuted,
    },
    safeBlock: {
      marginTop: 8,
      marginBottom: 4,
      borderWidth: 1,
      borderColor: theme.primary,
      borderRadius: 12,
      padding: 10,
      gap: 6,
    },
    safeTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 14,
      color: theme.primary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    safeHint: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 18,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    cleanButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: theme.background,
    },
    cleanText: {
      fontFamily: APP_FONT.bold,
      fontSize: 14,
      color: theme.primary,
    },
    lowerContent: { flex: 1, backgroundColor: theme.background },
    lowerContentInner: { flexGrow: 1, backgroundColor: theme.background, paddingBottom: 48 },
  });
