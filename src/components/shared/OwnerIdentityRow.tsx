import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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

interface Props {
  ownerId: string;
  username?: string | null;
  avatarUrl?: string | null;
  accountType?: string | null;
  size?: number;
  onImage?: boolean;
  maxNameWidth?: number;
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
}: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [author, setAuthor] = useState<CommunityAuthor | null>(null);

  const role = getCommunityAccountType(accountType);
  const nameColors = role
    ? getAccountTypeNameColors(role, mode === "dark")
    : [theme.textPrimary];
  const nameColor = nameColors[0];

  const openProfile = async () => {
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
        onPress={openProfile}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`بروفايل ${username}`}
      >
        <UserAvatar avatarUri={avatarUrl ?? null} border={null} size={size} />
        {nameColors.length > 1 ? (
          <GradientText colors={nameColors} style={[styles.name, maxNameWidth ? { maxWidth: maxNameWidth } : null]} numberOfLines={1}>
            {username}
          </GradientText>
        ) : (
        <View style={styles.namePill}>
          <Text
            style={[styles.name, styles.nameOnPill, maxNameWidth ? { maxWidth: maxNameWidth } : null]}
            numberOfLines={1}
          >
            {username}
          </Text>
        </View>
        )}
      </Pressable>
      <PublicProfileBottomSheet
        visible={!!author}
        author={author}
        onClose={() => setAuthor(null)}
      />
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
