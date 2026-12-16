// src/components/community/PublicProfileBottomSheet.tsx
//
// The sheet that opens when a username is tapped anywhere in the app: the
// owner chip on an offer, the leader on a team, a post author. Sizes follow the
// approved public-profile-sheet mockup: a 270 band over the user's own
// background, the identity row on the same side as the profile screen, a 84
// fade so light mode dissolves into the page instead of leaving a grey stripe,
// the hero and role chips, and one full-width close.

import React, { useEffect, useState } from "react";
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import {
  CommunityAuthor,
  getAccountTypeNameColors,
  getCommunityAccountType,
  ACCOUNT_TYPE_LABELS,
} from "../../constants/communityRoles";
import { HokRank } from "../../constants/ranks";
import { useTheme } from "../../context/ThemeContext";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { APP_FONT } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { RootState } from "../../store/store";
import GradientText from "../shared/GradientText";
import RankBadge from "../shared/RankBadge";
import ToastAwareModal from "../shared/ToastAwareModal";
import UserAvatar from "../profile/UserAvatar";
import { getProfileBackground } from "../../constants/profileBackgrounds";
import { fetchTeamTagForUser } from "../../services/teams";
import TeamTagBadge from "../shared/TeamTagBadge";

interface Props { visible: boolean; author: CommunityAuthor | null; onClose: () => void }


export default function PublicProfileBottomSheet({ visible, author, onClose }: Props) {
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const styles = createStyles(theme, bottomPadding);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const [backgroundFailed, setBackgroundFailed] = useState(false);
  const [teamTag, setTeamTag] = useState<string | null>(null);
  useEffect(() => setBackgroundFailed(false), [author?.id, author?.active_background_id]);
  useEffect(() => {
    let alive = true;
    setTeamTag(null);
    if (!author?.id) return () => { alive = false; };
    void fetchTeamTagForUser(author.id).then((value) => { if (alive) setTeamTag(value); });
    return () => { alive = false; };
  }, [author?.id]);

  const communityAccountType = getCommunityAccountType(author?.account_type);
  const accountTypeLabel = communityAccountType ? ACCOUNT_TYPE_LABELS[communityAccountType] : "";
  const rank: HokRank | null = author?.rank ? { ...author.rank, rank_key: "community" } : null;
  const usernameColors = communityAccountType
    ? getAccountTypeNameColors(communityAccountType, theme.textPrimary === "#FFFFFF")
    : [theme.textPrimary];
  const heroName = allHeroes.find((hero) => String(hero.id) === String(author?.tags?.main_hero_id ?? ""))?.name?.ar ?? null;
  const roles = author?.tags?.roles ?? [];

  const copyId = async () => {
    if (!author?.short_id) return;
    try {
      await Clipboard.setStringAsync(author.short_id);
      Toast.show({ type: "success", text1: "تم نسخ المعرّف", text2: `ID: ${author.short_id}` });
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر نسخ المعرّف", text2: "حاول مرة أخرى." });
    }
  };

  return (
    <ToastAwareModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="إغلاق الملف الشخصي" />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {author && <>
              <ImageBackground
                source={backgroundFailed ? getProfileBackground(null) : getProfileBackground(author.active_background_id)}
                style={styles.profileHeaderContainer}
                imageStyle={styles.profileBackgroundImage}
                resizeMode="cover"
                onError={() => setBackgroundFailed(true)}
              >
                <View style={styles.headerOverlay}>
                  <LinearGradient pointerEvents="none" colors={["transparent", "rgba(0,0,0,0.34)", "rgba(0,0,0,0.72)"]} locations={[0, 0.5, 1]} style={styles.identityScrim} />
                  <LinearGradient pointerEvents="none" colors={["transparent", theme.background]} locations={[0, 1]} style={styles.bottomFade} />
                  <View style={styles.userInfoContainer}>
                    <UserAvatar avatarUri={author.avatar_url} border={null} size={70} />
                    <View style={styles.userInfoText}>
                      <View style={styles.nameAndBadgeContainer}>
                        {usernameColors.length > 1
                          ? <GradientText colors={usernameColors} style={styles.username} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{author.username}</GradientText>
                          : <Text style={styles.username} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{author.username}</Text>}
                        {!!accountTypeLabel && <Text style={styles.communityRoleBadge}>{accountTypeLabel}</Text>}
                      </View>
                      <View style={styles.subtitleRow}>
                        {rank && <RankBadge rank={rank} size={22} />}
                        {rank && <Text style={styles.subtitleText}>{rank.name_ar}</Text>}
                        <TeamTagBadge tag={teamTag} />
                      </View>
                      <Pressable style={styles.idContainer} onPress={() => void copyId()} disabled={!author.short_id} accessibilityRole="button" accessibilityLabel="نسخ معرّف المستخدم">
                        <Ionicons name="copy-outline" size={14} color={theme.onImage} />
                        <Text style={styles.shortId}>ID: {author.short_id ?? "—"}</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              </ImageBackground>

              <View style={styles.tagsContainer}>
                {!!heroName && <View style={styles.tagChip}><Text style={styles.tagChipText}>{heroName}</Text></View>}
                {roles.map((role) => <View key={role} style={styles.tagChip}><Text style={styles.tagChipText}>{role}</Text></View>)}
              </View>
            </>}
          </ScrollView>
          <Pressable onPress={onClose} style={styles.closeButton} accessibilityRole="button">
            <Text style={styles.closeText}>إغلاق</Text>
          </Pressable>
        </View>
      </View>
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors, bottom: number) => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: theme.backdrop },
  sheet: {
    width: "100%",
    maxHeight: "90%",
    backgroundColor: theme.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
    paddingBottom: bottom,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: -18 },
  },
  handle: { alignSelf: "center", width: 42, height: 4, borderRadius: 4, backgroundColor: theme.border, marginTop: 10, marginBottom: 4 },
  scrollContent: { paddingBottom: 0 },
  profileHeaderContainer: { width: "100%", height: 270, backgroundColor: theme.surface, overflow: "hidden" },
  profileBackgroundImage: { resizeMode: "cover" },
  headerOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: "flex-end", paddingBottom: 34 },
  // The identity row stands on this scrim, so it stays dark enough for white
  // type even in light mode, where the fade below washes the band to cream.
  identityScrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: "78%" },
  // The band has to dissolve into the cream page rather than stop on a grey
  // line, but the fade only covers the bottom strip the text does not use.
  bottomFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 30 },
  userInfoContainer: { flexDirection: "row-reverse", alignItems: "flex-end", paddingHorizontal: 20, gap: 14 },
  userInfoText: { flex: 1, minWidth: 0, alignItems: "flex-end", gap: 4 },
  nameAndBadgeContainer: { flexDirection: "row-reverse", alignItems: "center", gap: 6, maxWidth: "100%" },
  username: {
    fontFamily: APP_FONT.bold,
    fontSize: 24,
    lineHeight: 34,
    color: "#FFFFFF",
    flexShrink: 1,
    textShadowColor: "rgba(0,0,0,0.65)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  communityRoleBadge: {
    fontFamily: APP_FONT.bold,
    fontSize: 10,
    lineHeight: 14,
    color: "#FFFFFF",
    backgroundColor: "rgba(20,24,33,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
    overflow: "hidden",
  },
  subtitleRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
  subtitleText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 11,
    lineHeight: 18,
    color: "#FFFFFF",
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowRadius: 4,
  },
  idContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
    backgroundColor: "rgba(0,0,0,0.72)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  shortId: { fontFamily: APP_FONT.regular, fontSize: 11, lineHeight: 18, color: "#FFFFFF", writingDirection: "ltr" },
  tagsContainer: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 4, paddingHorizontal: 16, paddingTop: 2, marginTop: -4 },
  tagChip: {
    backgroundColor: theme.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.goldHairline,
    borderRadius: 15,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagChipText: { fontFamily: APP_FONT.regular, fontSize: 11, lineHeight: 18, color: theme.textSecondary },
  closeButton: {
    marginHorizontal: 18,
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.surfaceElevated,
  },
  closeText: { fontFamily: APP_FONT.bold, fontSize: 13, lineHeight: 22, color: theme.textPrimary },
});
