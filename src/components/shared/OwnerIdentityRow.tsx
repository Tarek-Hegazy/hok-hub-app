import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { RADIUS } from "../../theme/layout";
import { ThemeColors } from "../../theme/theme";
import {
  CommunityAuthor,
  getAccountTypeNameColors,
  getCommunityAccountType,
} from "../../constants/communityRoles";
import { supabase } from "../../lib/supabaseClient";
import { FALLBACK_RANKS } from "../../constants/ranks";
import UserAvatar from "../profile/UserAvatar";
import GradientText from "./GradientText";
import PublicProfileBottomSheet from "../community/PublicProfileBottomSheet";
import AdminRing, { getAdminNameStyle, isAdminAccount } from "./AdminIdentity";
import useAccountTypeStyles from "../../hooks/useAccountTypeStyles";

interface Props {
  ownerId: string;
  username?: string | null;
  avatarUrl?: string | null;
  accountType?: string | null;
  size?: number;
  onImage?: boolean;
  maxNameWidth?: number;
  /** يشغّل إطار الأدمن وستايل اسمه. */
  showAdminFrame?: boolean;
  /** نسخة شكل إطار الأدمن: a = ذهبي رفيع، b = لون التطبيق. */
  adminVariant?: "a" | "b";
  /** false = صف للعرض بس، من غير ضغط ولا شيت (زي رسايل شات الفرقة). */
  interactive?: boolean;
  /** مكان الصورة: start = يمين الاسم (افتراضي)، end = شمال الاسم زي واتساب. */
  avatarSide?: "start" | "end";
}

/**
 * Owner identity row (avatar + name in role color). Tapping opens the same
 * public-profile bottom sheet used for post authors in Community/Events.
 */
export default function OwnerIdentityRow({
  ownerId,
  username,
  avatarUrl,
  accountType,
  size = 28,
  onImage = false,
  maxNameWidth,
  showAdminFrame = true,
  adminVariant = "a",
  interactive = true,
  avatarSide = "start",
}: Props) {
  const { theme, mode } = useTheme();
  useAccountTypeStyles();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [author, setAuthor] = useState<CommunityAuthor | null>(null);
  const navigation = useNavigation<any>();
  const myId = useSelector(
    (state: RootState) => state.auth.session?.user?.id ?? state.profile.profile?.id ?? null,
  );

  const role = getCommunityAccountType(accountType);
  const nameColors = role
    ? getAccountTypeNameColors(role, mode === "dark")
    : [theme.textPrimary];
  const nameColor = nameColors[0];
  const admin = showAdminFrame && isAdminAccount(accountType);
  const adminNameStyle = admin ? getAdminNameStyle(theme, adminVariant, onImage, mode === "dark") : null;

  const openProfile = async () => {
    // اسمك انت: روح على تبويب حسابي بدل ما تفتح شيت البروفايل العام.
    if (myId && ownerId === myId) {
      navigation.navigate("الحساب");
      return;
    }
    const { data, error } = await supabase
      .from("community_author_profiles")
      .select(
        "id, username, avatar_url, account_type, short_id, tags, highest_rank_id, active_background_id"
      )
      .eq("id", ownerId)
      .maybeSingle();
    if (error || !data) {
      Toast.show({ type: "error", text1: "تعذر فتح البروفايل" });
      return;
    }
    const { data: rankRow } = data.highest_rank_id
      ? await supabase.from("hok_ranks").select("id,name_ar,name_en,badge_url,tier_order,accent_color").eq("id", data.highest_rank_id).maybeSingle()
      : { data: null };
    setAuthor({
      id: data.id,
      username: data.username,
      avatar_url: data.avatar_url,
      account_type: data.account_type,
      short_id: data.short_id,
      tags: data.tags,
      highest_rank_id: data.highest_rank_id,
      active_background_id: data.active_background_id,
      rank: rankRow ? { ...rankRow, rank_key: "community" } : FALLBACK_RANKS.find((r) => r.rank_key === data.highest_rank_id) ?? null,
      favorite_hero: null,
    });
  };

  if (!username) return null;

  return (
    <>
      <Pressable
        onPress={interactive ? openProfile : undefined}
        disabled={!interactive}
        style={[styles.row, avatarSide === "end" ? { flexDirection: "row" } : null]}
        accessibilityRole={interactive ? "button" : undefined}
        accessibilityLabel={interactive ? `بروفايل ${username}` : undefined}
      >
        <AdminRing accountType={showAdminFrame ? accountType : null} radius={size / 2} variant={adminVariant}>
          <UserAvatar avatarUri={avatarUrl ?? null} border={null} size={size} showBorder={!admin} />
        </AdminRing>
        {admin ? (
          <View style={onImage ? styles.namePill : null}>
            <Text
              style={[
                styles.name,
                onImage ? styles.nameOnPill : { color: theme.textPrimary },
                adminNameStyle,
                maxNameWidth ? { maxWidth: maxNameWidth } : null,
              ]}
              numberOfLines={1}
            >
              {username}
            </Text>
          </View>
        ) : nameColors.length > 1 ? (
          <GradientText colors={nameColors} style={[styles.name, maxNameWidth ? { maxWidth: maxNameWidth } : null]} numberOfLines={1}>
            {username}
          </GradientText>
        ) : (
        <View style={onImage ? styles.namePill : null}>
          <Text
            style={[
              styles.name,
              onImage ? styles.nameOnPill : { color: theme.textPrimary },
              maxNameWidth ? { maxWidth: maxNameWidth } : null,
            ]}
            numberOfLines={1}
          >
            {username}
          </Text>
        </View>
        )}
      </Pressable>
      {interactive && (
        <PublicProfileBottomSheet
          visible={!!author}
          author={author}
          onClose={() => setAuthor(null)}
        />
      )}
    </>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-start",
    paddingVertical: 2,
    minHeight: 36,
  },
  name: { ...TYPOGRAPHY.caption, fontFamily: APP_FONT.bold },
  namePill: {
    backgroundColor: theme.glass,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  nameOnPill: { color: theme.onImage },
});
