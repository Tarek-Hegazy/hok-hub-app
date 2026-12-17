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
import { CHIP } from "../../theme/chips";
import { ThemeColors } from "../../theme/theme";
import { RootState } from "../../store/store";
import GradientText from "../shared/GradientText";
import RankBadge from "../shared/RankBadge";
import BottomSheet from "../shared/BottomSheet";
import UserAvatar from "../profile/UserAvatar";
import AdminRing, { getAdminNameStyle, isAdminAccount } from "../shared/AdminIdentity";
import { getProfileBackground } from "../../constants/profileBackgrounds";
import { fetchTeamTagForUser } from "../../services/teams";
import TeamTagBadge from "../shared/TeamTagBadge";

interface Props { visible: boolean; author: CommunityAuthor | null; onClose: () => void }


export default function PublicProfileBottomSheet({ visible, author, onClose }: Props) {
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const styles = createStyles(theme);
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

  // One line only, and the ID never leaves it: the rank, the team badge and the
  // ID keep their place, and the hero/role chips are the ones that give way,
  // folding into a single "+N" chip when the line runs out of room.
  const GAP = 5;
  const chips = [
    ...(heroName ? [{ key: "hero", label: heroName }] : []),
    ...(roles.length ? [{ key: "roles", label: roles.join(" · ") }] : []),
  ];
  const [rowWidth, setRowWidth] = useState(0);
  const [rankWidth, setRankWidth] = useState(0);
  const [teamWidth, setTeamWidth] = useState(0);
  const [idWidth, setIdWidth] = useState(0);
  const [chipWidths, setChipWidths] = useState<number[]>([]);
  const fixedWidth =
    rankWidth + teamWidth + idWidth + (rank ? GAP : 0) + (teamTag ? GAP : 0) + GAP;
  const room = rowWidth > 0 && fixedWidth > 0 ? rowWidth - fixedWidth : Number.POSITIVE_INFINITY;
  const budget = Number.isFinite(room) ? room - 30 : room;
  const shown: number[] = [];
  let used = 0;
  chips.forEach((chip, index) => {
    const width = chipWidths[index] ?? 0;
    if (width === 0) {
      shown.push(index);
      return;
    }
    if (used + width + GAP <= budget) {
      shown.push(index);
      used += width + GAP;
    }
  });
  const hidden = chips.length - shown.length;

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
    <BottomSheet visible={visible} onClose={onClose} padding={0} handleSpacing={8} maxHeightRatio={0.9}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}>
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
                    <AdminRing accountType={author.account_type} radius={35} variant="b">
                      <UserAvatar avatarUri={author.avatar_url} border={null} size={70} showBorder={!isAdminAccount(author.account_type)} />
                    </AdminRing>
                    <View style={styles.userInfoText}>
                      <View style={styles.nameAndBadgeContainer}>
                        {isAdminAccount(author.account_type)
                          ? <Text style={[styles.username, getAdminNameStyle(theme, "b", true)]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{author.username}</Text>
                          : usernameColors.length > 1
                          ? <GradientText colors={usernameColors} style={styles.username} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{author.username}</GradientText>
                          : <Text style={styles.username} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{author.username}</Text>}
                        {!!accountTypeLabel && <Text style={styles.communityRoleBadge}>{accountTypeLabel}</Text>}
                      </View>
                      {/* One line under the name: rank, team tag, the hero and role
                          chips, then the ID. The ID is the first thing that gives
                          way when the line runs out of room. */}
                      <View style={styles.metaRow} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
                        {rank && (
                          <View style={styles.rankChip} onLayout={(e) => setRankWidth(e.nativeEvent.layout.width)}>
                            <RankBadge rank={rank} size={20} />
                            <Text style={styles.subtitleText} numberOfLines={1}>{rank.name_ar}</Text>
                          </View>
                        )}
                        <View onLayout={(e) => setTeamWidth(e.nativeEvent.layout.width)}>
                          <TeamTagBadge tag={teamTag} />
                        </View>
                        {shown.map((index) => (
                          <View key={chips[index].key} style={styles.tagChip}>
                            <Text style={styles.tagChipText} numberOfLines={1}>{chips[index].label}</Text>
                          </View>
                        ))}
                        {hidden > 0 && (
                          <View style={styles.tagChip}><Text style={styles.tagChipText}>+{hidden}</Text></View>
                        )}
                        <Pressable style={styles.idContainer} onLayout={(e) => setIdWidth(e.nativeEvent.layout.width)} onPress={() => void copyId()} disabled={!author.short_id} accessibilityRole="button" accessibilityLabel="نسخ معرّف المستخدم">
                          <Ionicons name="copy-outline" size={12} color={theme.onImage} />
                          <Text style={styles.shortId} numberOfLines={1}>{author.short_id ?? "—"}</Text>
                        </Pressable>
                        {/* Invisible copies, only here to measure each chip once. */}
                        <View style={styles.measureRow} pointerEvents="none">
                          {chips.map((chip, index) => (
                            <View
                              key={chip.key}
                              style={styles.tagChip}
                              onLayout={(e) => setChipWidths((prev) => {
                                const next = [...prev];
                                next[index] = e.nativeEvent.layout.width;
                                return next;
                              })}
                            >
                              <Text style={styles.tagChipText}>{chip.label}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              </ImageBackground>

            </>}
          </ScrollView>
          <Pressable onPress={onClose} style={styles.closeButton} accessibilityRole="button">
            <Text style={styles.closeText}>إغلاق</Text>
          </Pressable>
    </BottomSheet>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  scrollContent: { paddingBottom: 0 },
  profileHeaderContainer: { width: "100%", height: 240, backgroundColor: theme.surface, overflow: "hidden" },
  profileBackgroundImage: { resizeMode: "cover" },
  headerOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: "flex-end", paddingBottom: 14 },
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
  // A single line that never wraps: chips keep their size, the ID shrinks and
  // drops its text before anything else does.
  metaRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5, maxWidth: "100%", overflow: "hidden" },
  // Every chip can give up a little width with an ellipsis, and the ID gives up
  // the most, so nothing is ever sliced down the middle.
  rankChip: { flexDirection: "row-reverse", alignItems: "center", gap: 4, flexShrink: 0 },
  measureRow: { position: "absolute", top: 0, left: -9999, flexDirection: "row-reverse", alignItems: "center", gap: 5, opacity: 0 },
  subtitleText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 11,
    lineHeight: 18,
    color: "#FFFFFF",
    flexShrink: 1,
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowRadius: 4,
  },
  idContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexShrink: 0,
    backgroundColor: "rgba(0,0,0,0.72)",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  shortId: { fontFamily: APP_FONT.regular, fontSize: 10.5, lineHeight: 16, color: "#FFFFFF", writingDirection: "ltr", flexShrink: 1 },
  tagChip: {
    flexShrink: 0,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.goldRim,
    borderRadius: CHIP.borderRadius,
    paddingHorizontal: CHIP.paddingHorizontal,
    paddingVertical: CHIP.paddingVertical,
  },
  tagChipText: { fontFamily: CHIP.fontFamily, fontSize: CHIP.fontSize, lineHeight: CHIP.lineHeight, color: theme.textPrimary },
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
