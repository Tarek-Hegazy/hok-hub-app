// src/screens/account/AccountSettingsScreen.tsx
//
// شاشة «إعدادات الحساب» اللي بتفتح من الترس في البروفايل: تلات تابات
// (الحساب / الملف الشخصي / الخصوصية). التابات التلاتة بتفضل مركّبة وبنخفي
// غير النشط، فكل تاب بيحتفظ بحالته لو رجعت له. تسجيل الخروج بقى هنا في تاب
// «الحساب» (طارق 18 ديسمبر: مكانه جوه الإعدادات اللي بتفتح من الترس، مش زرار
// في آخر صفحة البروفايل).

import React, { useCallback, useEffect, useMemo, useState } from "react";

import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT, SCREEN_TOP_GAP } from "../../theme/layout";
import { RootState, AppDispatch } from "../../store/store";
import { fetchProfile } from "../../store/slices/profileSlice";
import { fetchRanks } from "../../store/slices/ranksSlice";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import { fetchEquipment } from "../../store/slices/equipmentSlice";
import { fetchSpells } from "../../store/slices/spellsSlice";
import { fetchEmblems } from "../../store/slices/emblemsSlice";
import { fetchTalents } from "../../store/slices/talentsSlice";
import { fetchCarousel } from "../../store/slices/carouselSlice";
import {
  CONTENT_DAILY_SYNC_ENABLED,
  canManualRefreshToday,
  forceContentSyncOnce,
  markManualRefresh,
} from "../../lib/contentSyncGate";
import { AppNavigationProp } from "../../navigation/types";
import { supabase } from "../../lib/supabaseClient";
import {
  clearStorageCache,
  formatBytes,
  measureStorage,
  type StorageBreakdown,
} from "../../lib/storageMaintenance";
import CustomHeader from "../../components/shared/CustomHeader";
import NameActionsModal from "../../components/profile/NameActionsModal";
import AvatarActionsModal from "../../components/profile/AvatarActionsModal";
import BackgroundActionsModal from "../../components/profile/BackgroundActionsModal";
import EditGameplayModal from "../../components/profile/EditGameplayModal";
import ImageViewerModal from "../../components/shared/ImageViewerModal";
import ConfirmationModal from "../../components/shared/ConfirmationModal";
import { useAvatarUploader } from "../../hooks/useAvatarUploader";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { getCurrentAuthProvider, signOut } from "../../services/authService";
import { getAccountTypeDisplayLabel } from "../../constants/communityRoles";
import {
  USERNAME_ALLOWED_PATTERN,
  USERNAME_MAX_LENGTH,
  sanitizeUsernameInput,
} from "../../utils/username";
import { Hero } from "../../store/slices/heroesSlice";

type TabKey = "account" | "profile" | "privacy";

const TABS: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "account", label: "الحساب", icon: "person-outline" },
  { key: "profile", label: "الملف الشخصي", icon: "image-outline" },
  { key: "privacy", label: "الخصوصية", icon: "shield-checkmark-outline" },
];

const GAMEPLAY_ROLE_OPTIONS = ["موساشي", "ساحر", "مقاتل", "دعم", "قناص", "غابة"];

export default function AccountSettingsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();
  const insets = useSafeAreaInsets();
  const isConnected = useNetworkStatus();

  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const ranks = useSelector((state: RootState) => state.ranks.items);

  const { pickAndUploadAvatar } = useAvatarUploader();

  const [tab, setTab] = useState<TabKey>("account");
  const [, setLoading] = useState(false);
  const [provider, setProvider] = useState<string | null>(null);
  const [newUsername, setNewUsername] = useState("");

  const [avatarModal, setAvatarModal] = useState(false);
  const [backgroundModal, setBackgroundModal] = useState(false);
  const [usernameModal, setUsernameModal] = useState(false);
  const [gameplayModal, setGameplayModal] = useState(false);
  const [confirmUsername, setConfirmUsername] = useState(false);
  const session = useSelector((state: RootState) => state.auth.session);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [imageViewer, setImageViewer] = useState({ visible: false, url: null as string | null });

  React.useEffect(() => {
    getCurrentAuthProvider()
      .then(setProvider)
      .catch(() => setProvider(null));
  }, []);

  React.useEffect(() => {
    void dispatch(fetchRanks());
  }, [dispatch]);

  const isPasswordAccount = provider === null || provider === "email";

  const handleChangeAvatar = useCallback(async () => {
    setAvatarModal(false);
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
      Toast.show({ type: "success", text1: "تم بنجاح", text2: "تم تحديث الصورة الشخصية!" });
    } else if (result.error) {
      Toast.show({ type: "error", text1: "خطأ", text2: result.error });
    }
  }, [isConnected, pickAndUploadAvatar]);

  const handleConfirmUsername = useCallback(async () => {
    if (!user) return;
    // تغيير الاسم بيتكتب على السيرفر: بنوقف قبل المحاولة لو مفيش نت.
    if (isConnected === false) {
      setConfirmUsername(false);
      Toast.show({
        type: "error",
        text1: "محتاج اتصال بالإنترنت",
        text2: "لا يمكن تغيير الاسم بدون إنترنت.",
      });
      return;
    }
    const username = sanitizeUsernameInput(newUsername).trim().slice(0, USERNAME_MAX_LENGTH);
    if (username.length < 3 || !USERNAME_ALLOWED_PATTERN.test(username)) {
      Toast.show({
        type: "error",
        text1: "اسم غير صالح",
        text2: `استخدم 3 إلى ${USERNAME_MAX_LENGTH} حرفًا أو رقمًا أو شرطة سفلية.`,
      });
      return;
    }
    setConfirmUsername(false);
    setLoading(true);
    try {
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
        if (error.message?.includes("USERNAME_INVALID")) {
          Toast.show({
            type: "error",
            text1: "اسم غير صالح",
            text2: `استخدم 3 إلى ${USERNAME_MAX_LENGTH} حرفًا عربي أو إنجليزي.`,
          });
          return;
        }
        throw error;
      }
      await dispatch(fetchProfile({ user, lastSync: null }));
      Toast.show({ type: "success", text1: "تم بنجاح", text2: "تم تغيير الاسم بنجاح!" });
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: (err as { message?: string })?.message || "فشل تغيير الاسم.",
      });
    } finally {
      setLoading(false);
    }
  }, [dispatch, newUsername, user, isConnected]);

  const handleSaveGameplay = useCallback(
    async (data: { hero: Hero | null; roles: string[]; highestRankId: string | null }) => {
      if (!user || !profile) return;
      const heroId = data.hero
        ? (allHeroes.find((hero) => String(hero.id) === String(data.hero?.id))?.id ?? null)
        : null;
      if (data.hero && !heroId) return;
      const roles = [...new Set(data.roles)]
        .filter((role) => GAMEPLAY_ROLE_OPTIONS.includes(role))
        .slice(0, 2);
      const rank = data.highestRankId
        ? ranks.find(
            (item) => item.id === data.highestRankId || item.rank_key === data.highestRankId,
          )
        : null;
      if (data.highestRankId && !rank) return;
      setGameplayModal(false);
      setLoading(true);
      try {
        const newTags = {
          ...(profile.tags as Record<string, unknown> | null | undefined),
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
        Toast.show({ type: "success", text1: "تم بنجاح", text2: "تم تحديث معلومات اللعب!" });
      } catch (err) {
        Toast.show({
          type: "error",
          text1: "حدث خطأ",
          text2: (err as { message?: string })?.message || "فشل تحديث المعلومات.",
        });
      } finally {
        setLoading(false);
      }
    },
    [allHeroes, dispatch, profile, ranks, user],
  );

  const heroName = (() => {
    const heroId = (profile?.tags as Record<string, unknown> | null | undefined)?.main_hero_id;
    if (!heroId) return null;
    const hero = allHeroes.find((item) => String(item.id) === String(heroId));
    const name = hero?.name;
    if (!name) return null;
    return typeof name === "string" ? name : (name.ar ?? name.en ?? null);
  })();
  const roles = ((profile?.tags as Record<string, unknown> | null | undefined)?.roles ??
    []) as string[];
  const rankName = profile?.highest_rank_id
    ? (ranks.find((item) => item.id === profile.highest_rank_id)?.name_ar ?? null)
    : null;

  // «تحديث المحتوى»: بيتخطى بوابة اليوم، ومسموح مرة واحدة في اليوم لكل جهاز.
  const handleManualRefresh = useCallback(async () => {
    if (!(await canManualRefreshToday())) {
      Toast.show({
        type: "info",
        text1: "المحتوى محدّث بالفعل",
        text2: "تقدر تسحب المحتوى تاني بكرة.",
      });
      return;
    }
    forceContentSyncOnce();
    try {
      await Promise.all([
        dispatch(fetchHeroes(null)).unwrap(),
        dispatch(fetchEquipment(null)).unwrap(),
        dispatch(fetchSpells(null)).unwrap(),
        dispatch(fetchEmblems(null)).unwrap(),
        dispatch(fetchTalents(null)).unwrap(),
        dispatch(fetchCarousel(null)).unwrap(),
      ]);
      await markManualRefresh();
      Toast.show({ type: "success", text1: "المحتوى اتحدّث" });
    } catch {
      Toast.show({
        type: "error",
        text1: "التحديث ماحصلش",
        text2: "اتأكد من النت وحاول مرة أخرى.",
      });
    }
  }, [dispatch]);

  // «تنظيف المساحة»: بيقيس كاش الصور والملفات اليتيمة والمؤقتة، ويمسحها.
  // المحتوى المخزن (offlineStore) والحساب مش داخلين في المسح خالص.
  const [storage, setStorage] = useState<StorageBreakdown | null>(null);
  const [lastFreed, setLastFreed] = useState<number | null>(null);
  const [cleaning, setCleaning] = useState(false);

  const refreshStorage = useCallback(() => {
    void measureStorage()
      .then(setStorage)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refreshStorage();
  }, [refreshStorage]);

  const handleCleanCache = useCallback(() => {
    if (cleaning) return;
    setCleaning(true);
    void clearStorageCache()
      .then(({ after, freedBytes }) => {
        setStorage(after);
        setLastFreed(freedBytes);
        Toast.show({
          type: "success",
          text1: "تم التنظيف",
          text2: `اتمسح ${formatBytes(freedBytes)}، فاضل ${formatBytes(after.cacheBytes)}.`,
        });
      })
      .catch(() => {
        Toast.show({ type: "error", text1: "التنظيف ماحصلش", text2: "حاول مرة أخرى." });
      })
      .finally(() => setCleaning(false));
  }, [cleaning]);

  const renderTab = () => {
    if (tab === "account") {
      return (
        <View style={styles.tabBody}>
          <SectionCard title="الاسم">
            <Row label="اسم المستخدم" value={profile?.username ?? "—"} />
            <ActionRow
              icon="create-outline"
              label="تغيير الاسم"
              hint={profile?.username_changed_at ? "مرة كل 14 يوم" : undefined}
              onPress={() => setUsernameModal(true)}
            />
          </SectionCard>

          <SectionCard title="كلمة المرور">
            {isPasswordAccount ? (
              <ActionRow
                icon="lock-closed-outline"
                label="تغيير كلمة المرور"
                hint="بيطلب كلمة المرور الحالية"
                onPress={() => navigation.navigate("ChangePassword")}
              />
            ) : (
              <View style={styles.noteRow}>
                <Ionicons name="logo-google" size={18} color={theme.primary} />
                <Text style={styles.noteText}>أنت مسجل الدخول بجوجل، مش محتاج كلمة مرور.</Text>
              </View>
            )}
          </SectionCard>

          {CONTENT_DAILY_SYNC_ENABLED ? (
            <SectionCard title="المحتوى">
              <ActionRow
                icon="refresh-outline"
                label="تحديث المحتوى"
                hint="مرة واحدة في اليوم"
                onPress={() => void handleManualRefresh()}
              />
            </SectionCard>
          ) : null}

          <SectionCard title="مساحة التخزين">
            <Row label="صور" value={formatBytes(storage?.imagesBytes ?? 0)} />
            <Row label="داتا" value={formatBytes(storage?.dataBytes ?? 0)} />
            <Row
              label="مؤقت ويتيم"
              value={formatBytes((storage?.tempBytes ?? 0) + (storage?.orphanBytes ?? 0))}
            />
            <Row
              label="الإجمالي"
              value={formatBytes(
                (storage?.imagesBytes ?? 0) +
                  (storage?.dataBytes ?? 0) +
                  (storage?.tempBytes ?? 0) +
                  (storage?.orphanBytes ?? 0),
              )}
            />
            {lastFreed != null ? (
              <Row label="اتمسح آخر مرة" value={formatBytes(lastFreed)} />
            ) : null}
            <ActionRow
              icon="trash-outline"
              label={cleaning ? "بيتمسح…" : "تنظيف"}
              hint="بيشيل المؤقت والمكرر واليتيم — الصور المخزنة والداتا بيفضلوا زي ما هما"
              onPress={handleCleanCache}
            />
          </SectionCard>

          <SectionCard title="الخصوصية">
            <ActionRow
              icon="shield-outline"
              label="المحظورين"
              hint="الأعضاء الذين حظرتهم — استرجع أي عضو بضغطة"
              onPress={() => navigation.navigate("BlockedUsers")}
            />
          </SectionCard>

          <SectionCard title="البريد الإلكتروني">
            <Row label="الإيميل" value={user?.email ?? "—"} ltr />
            <Text style={styles.hint}>للعلم فقط — مش بيتغير من هنا.</Text>
          </SectionCard>

          {/* آخر التاب: حذف الحساب (مطلوب لمتجر Google Play) وتحته تسجيل
              الخروج كآخر عنصر — طارق 19 ديسمبر. */}
          {session ? (
            <SectionCard title="حذف الحساب">
              <ActionRow
                icon="trash-outline"
                label="حذف الحساب نهائيًا"
                danger
                onPress={() => navigation.navigate("DeleteAccount" as never)}
              />
            </SectionCard>
          ) : null}

          {session ? (
            <SectionCard title="الخروج">
              <ActionRow
                icon="log-out-outline"
                label={signingOut ? "جاري تسجيل الخروج..." : "تسجيل الخروج"}
                danger
                onPress={() => setConfirmSignOut(true)}
              />
            </SectionCard>
          ) : null}
        </View>
      );
    }

    if (tab === "profile") {
      return (
        <View style={styles.tabBody}>
          <SectionCard title="الصورة والخلفية">
            <ActionRow
              icon="person-circle-outline"
              label="الصورة الشخصية"
              onPress={() => setAvatarModal(true)}
            />
            <ActionRow
              icon="image-outline"
              label="خلفية الملف"
              onPress={() => {
                // اختيار الخلفية بيحفظ على السيرفر، فبنمنعه من غير نت.
                if (isConnected === false) {
                  Toast.show({
                    type: "error",
                    text1: "محتاج اتصال بالإنترنت",
                    text2: "لا يمكن تغيير الخلفية بدون إنترنت.",
                  });
                  return;
                }
                setBackgroundModal(true);
              }}
            />
          </SectionCard>

          <SectionCard title="معلومات اللعب">
            <Row label="البطل المفضل" value={heroName ?? "—"} />
            <Row label="الأدوار" value={roles.length ? roles.join(" · ") : "—"} />
            <Row label="الرانك" value={rankName ?? "—"} />
            <ActionRow
              icon="create-outline"
              label="تعديل معلومات اللعب"
              onPress={() => setGameplayModal(true)}
            />
          </SectionCard>

          <SectionCard title="التاجات">
            <Row label="نوع الحساب" value={getAccountTypeDisplayLabel(profile?.account_type)} />
            <Row label="ID" value={profile?.short_id ?? "—"} ltr />
          </SectionCard>
        </View>
      );
    }

    return (
      <View style={styles.tabBody}>
        <SectionCard title="البيانات الشخصية">
          <Row label="الدولة" value={profile?.country ?? "—"} />
          <Row label="العمر" value={profile?.age != null ? String(profile.age) : "—"} />
          <Row
            label="الجنس"
            value={profile?.gender === "male" ? "ذكر" : profile?.gender === "female" ? "أنثى" : "—"}
          />
        </SectionCard>
        <View style={styles.noteRow}>
          <Ionicons name="information-circle-outline" size={18} color={theme.primary} />
          <Text style={styles.noteText}>
            الدولة والعمر والجنس للعرض فقط. لو محتاج تعديل الدولة، الإدارة بتعدلها من لوحة الأدمن.
          </Text>
        </View>
        {/* السياسة بتوعد بخدمة نسخة من البيانات، فالزرار لازم يبقى موجود (بند ١٧). */}
        <SectionCard title="بياناتك">
          <ActionRow
            icon="download-outline"
            label="اطلب نسخة من بياناتك"
            hint="بيوصل للإدارة وبنرد على إيميلك"
            onPress={() => navigation.navigate("DataRequest")}
          />
        </SectionCard>
      </View>
    );
  };

  // حارس: الزائر مالوش وصول لشاشة الإعدادات أصلًا.
  React.useEffect(() => {
    if (!session) {
      navigation.reset({ index: 0, routes: [{ name: "Tabs", params: { screen: "الرئيسية" } }] });
    }
  }, [session, navigation]);

  const handleSignOut = async () => {
    setSigningOut(true);
    // signOut بيطفي الجلسة وبيفكّ توكن الإشعارات، وبيعرض رسالة الخطأ بنفسه.
    await signOut();
    setSigningOut(false);
    setConfirmSignOut(false);
    // بعد الخروج بنرمي المستخدم على الرئيسية فورًا: شاشة الإعدادات مش مكان
    // للزائر، ومكانش المفروض يفضل واقف عليها.
    navigation.reset({ index: 0, routes: [{ name: "Tabs", params: { screen: "الرئيسية" } }] });
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="إعدادات الحساب" subtitle="الحساب والملف والخصوصية" canGoBack />

      <View style={styles.tabsRow}>
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setTab(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Ionicons
                name={item.icon}
                size={12}
                color={active ? theme.onPrimaryFill : theme.textSecondary}
              />
              <Text numberOfLines={1} style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          // آخر كارت لازم يطلع كامل فوق التاب بار + هامش بصري.
          { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 40 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {renderTab()}
      </ScrollView>

      <NameActionsModal
        visible={usernameModal}
        currentUsername={profile?.username ?? ""}
        usernameChangedAt={profile?.username_changed_at ?? null}
        onSaveUsername={(name) => {
          setUsernameModal(false);
          setNewUsername(name);
          setConfirmUsername(true);
        }}
        onClose={() => setUsernameModal(false)}
      />
      <AvatarActionsModal
        visible={avatarModal}
        onClose={() => setAvatarModal(false)}
        onView={() => {
          setAvatarModal(false);
          setImageViewer({ visible: true, url: profile?.avatar_url ?? null });
        }}
        onChange={() => void handleChangeAvatar()}
      />
      <BackgroundActionsModal visible={backgroundModal} onClose={() => setBackgroundModal(false)} />
      <EditGameplayModal
        visible={gameplayModal}
        onClose={() => setGameplayModal(false)}
        onSave={(data) => void handleSaveGameplay(data)}
      />
      <ImageViewerModal
        visible={imageViewer.visible}
        imageUrl={imageViewer.url}
        onClose={() => setImageViewer({ visible: false, url: null })}
      />
      <ConfirmationModal
        visible={confirmSignOut}
        title="تسجيل الخروج"
        message="هل تريد تسجيل الخروج من حسابك؟"
        confirmText="تسجيل الخروج"
        cancelText="إلغاء"
        destructive
        onConfirm={() => void handleSignOut()}
        onCancel={() => setConfirmSignOut(false)}
      />
      <ConfirmationModal
        visible={confirmUsername}
        title="تأكيد تغيير الاسم"
        message="هل تريد حفظ اسم المستخدم الجديد؟"
        confirmText="تأكيد"
        cancelText="إلغاء"
        onConfirm={() => void handleConfirmUsername()}
        onCancel={() => setConfirmUsername(false)}
      />
    </View>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

function Row({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, ltr && styles.rowValueLtr]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function ActionRow({
  icon,
  label,
  hint,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
  /** أجراء خطر (زي تسجيل الخروج): أيقونة ونص بلون الخطأ. */
  danger?: boolean;
}) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const tone = danger ? theme.error : theme.primary;
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.rowRight}>
        <Ionicons name={icon} size={18} color={tone} />
        <Text style={[styles.rowLabel, danger ? { color: theme.error } : null]}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    tabsRow: {
      flexDirection: "row-reverse",
      gap: 6,
      paddingHorizontal: 12,
      paddingTop: SPACING.sm,
    },
    tab: {
      flex: 1,
      minHeight: 40,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
      paddingHorizontal: 4,
    },
    tabActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    tabLabel: { ...TYPOGRAPHY.caption, fontSize: 10.5, color: theme.textSecondary, flexShrink: 0 },
    tabLabelActive: { color: theme.onSelectedFill },
    content: { padding: SPACING.lg, gap: SPACING.md, paddingTop: SCREEN_TOP_GAP },
    tabBody: { gap: SPACING.md },
    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      gap: SPACING.sm,
    },
    cardTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
    cardBody: { gap: 6 },
    row: {
      minHeight: 44,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: SPACING.sm,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
      paddingTop: 6,
    },
    rowRight: { flexDirection: "row-reverse", alignItems: "center", gap: 6, flex: 1 },
    rowLabel: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    rowValue: { ...TYPOGRAPHY.body, color: theme.textSecondary, flexShrink: 1, textAlign: "left" },
    rowValueLtr: { writingDirection: "ltr" },
    rowHint: { ...TYPOGRAPHY.caption, color: theme.textMuted },
    hint: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    noteRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      backgroundColor: theme.surface,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      padding: SPACING.sm,
    },
    noteText: { ...TYPOGRAPHY.caption, color: theme.textSecondary, flex: 1, textAlign: "right" },
  });
