// src/components/community/PublicProfileBottomSheet.tsx
//
// The sheet that opens when a username is tapped anywhere in the app: the
// owner chip on an offer, the leader on a team, a post author. It is the
// profile, in a sheet — the same band component, the same three cards — so a
// user reads the same identity wherever they land. The settings rows and the
// sign-out belong to the account's own profile only; another user's sheet
// stops after the cards.

import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import { CommunityAuthor } from "../../constants/communityRoles";
import { supabase } from "../../lib/supabaseClient";
import { useTheme } from "../../context/ThemeContext";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { APP_FONT } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { Profile } from "../../store/slices/profileSlice";
import { RootState } from "../../store/store";
import ConfirmationModal from "../shared/ConfirmationModal";
import ToastAwareModal from "../shared/ToastAwareModal";
import UserProfileHeader from "../profile/UserProfileHeader";
import ProfileMenuList from "../profile/ProfileMenuList";
import ProfileAuthActions from "../profile/ProfileAuthActions";

interface Props { visible: boolean; author: CommunityAuthor | null; onClose: () => void }

const noop = () => {};

export default function PublicProfileBottomSheet({ visible, author, onClose }: Props) {
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const styles = createStyles(theme, bottomPadding);
  const sessionUserId = useSelector((state: RootState) => state.auth.session?.user?.id);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const [signOutVisible, setSignOutVisible] = useState(false);

  const isOwnProfile = !!author?.id && author.id === sessionUserId;
  const heroName = allHeroes.find((hero) => String(hero.id) === String(author?.tags?.main_hero_id ?? ""))?.name?.ar ?? null;
  const roles = author?.tags?.roles ?? [];

  // The band is the profile's own component, so it needs a profile-shaped row.
  const bandProfile: Profile = {
    id: author?.id ?? "",
    updated_at: null,
    username: author?.username ?? "",
    avatar_url: author?.avatar_url ?? null,
    background_url: null,
    age: null,
    gender: null,
    points: 0,
    level: 0,
    xp: 0,
    is_verified: false,
    is_premium: false,
    account_type: author?.account_type ?? null,
    tags: {
      gender: null,
      main_hero_id: author?.tags?.main_hero_id ?? null,
      roles: author?.tags?.roles ?? null,
    },
    short_id: author?.short_id ?? null,
    active_background_id: author?.active_background_id ?? null,
    active_color_id: null,
    active_font_id: null,
    active_border_id: null,
    highest_rank_id: author?.highest_rank_id ?? null,
  };

  useEffect(() => {
    if (!visible) setSignOutVisible(false);
  }, [visible]);

  const copyId = async () => {
    if (!author?.short_id) return;
    try {
      await Clipboard.setStringAsync(author.short_id);
      Toast.show({ type: "success", text1: "تم نسخ المعرّف", text2: `ID: ${author.short_id}` });
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر نسخ المعرّف", text2: "حاول مرة أخرى." });
    }
  };

  const confirmSignOut = async () => {
    setSignOutVisible(false);
    const { error } = await supabase.auth.signOut();
    if (error) {
      Toast.show({ type: "error", text1: "فشل تسجيل الخروج", text2: "تعذر تسجيل الخروج. حاول مرة أخرى." });
      return;
    }
    onClose();
  };

  const cards = [
    { label: "أعلى رانك", value: author?.rank?.name_ar ?? "—" },
    { label: "البطل الرئيسي", value: heroName ?? "—" },
    { label: "الأدوار", value: roles.length ? roles.join(" · ") : "—" },
  ];

  return (
    <ToastAwareModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="إغلاق الملف الشخصي" />
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {author && <>
              <UserProfileHeader
                profile={bandProfile}
                theme={theme}
                editable={false}
                onAvatarPress={noop}
                onUsernamePress={noop}
                onTagsPress={noop}
                onSettingsPress={noop}
                onBackgroundPress={noop}
                onCopyId={() => void copyId()}
              />

              <View style={styles.content}>
                <View style={styles.stats}>
                  {cards.map((card) => (
                    <View key={card.label} style={styles.stat}>
                      <Text style={styles.statLabel} numberOfLines={1}>{card.label}</Text>
                      <Text style={styles.statValue} numberOfLines={1}>{card.value}</Text>
                    </View>
                  ))}
                </View>

                {isOwnProfile && <>
                  <View style={styles.sectionHead}>
                    <View style={styles.sectionHeadRight}>
                      <View style={styles.sectionRule} />
                      <View>
                        <Text style={styles.sectionTitle}>إعدادات الحساب</Text>
                        <Text style={styles.sectionSub}>المظهر والتفضيلات</Text>
                      </View>
                    </View>
                  </View>
                  <ProfileMenuList theme={theme} />
                  <ProfileAuthActions isLoggedIn onSignOut={() => setSignOutVisible(true)} loading={false} theme={theme} />
                </>}
              </View>
            </>}
          </ScrollView>

          <View pointerEvents="none" style={styles.grabWrap}>
            <View style={styles.grab} />
          </View>
          <Pressable onPress={onClose} style={styles.closeButton} accessibilityRole="button" accessibilityLabel="إغلاق">
            <Ionicons name="close" size={22} color={theme.onImage} />
          </Pressable>
        </View>
      </View>

      {isOwnProfile && (
        <ConfirmationModal
          visible={signOutVisible}
          title="تسجيل الخروج"
          message="هل تريد تسجيل الخروج من حسابك؟"
          confirmText="تأكيد"
          cancelText="إلغاء"
          onConfirm={() => void confirmSignOut()}
          onCancel={() => setSignOutVisible(false)}
        />
      )}
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors, bottom: number) => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: theme.backdrop },
  sheet: {
    width: "100%",
    maxHeight: "92%",
    backgroundColor: theme.background,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: "hidden",
    paddingBottom: bottom,
  },
  scrollContent: { paddingBottom: 22 },
  grabWrap: {
    position: "absolute",
    top: 9,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 6,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.85)",
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  closeButton: {
    position: "absolute",
    top: 22,
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.glass,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 6,
  },
  content: { paddingHorizontal: 15, paddingTop: 6 },
  stats: { flexDirection: "row", gap: 8 },
  stat: {
    flex: 1,
    minWidth: 0,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.goldBorder,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 9,
    alignItems: "flex-end",
    gap: 2,
  },
  statLabel: {
    fontFamily: APP_FONT.semibold,
    fontSize: 9.5,
    lineHeight: 14,
    color: theme.textMuted,
  },
  statValue: {
    fontFamily: APP_FONT.bold,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.cream,
  },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    marginTop: 14,
    marginBottom: 8,
  },
  sectionHeadRight: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  sectionRule: { width: 3, height: 34, borderRadius: 2, backgroundColor: theme.primary },
  sectionTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 17,
    lineHeight: 24,
    color: theme.textPrimary,
    textAlign: "right",
    writingDirection: "rtl",
  },
  sectionSub: {
    fontFamily: APP_FONT.semibold,
    fontSize: 12.5,
    lineHeight: 19,
    color: theme.sectionSubtitle,
    textAlign: "right",
    writingDirection: "rtl",
    marginTop: -1,
  },
});
