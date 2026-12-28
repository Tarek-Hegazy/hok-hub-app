// src/components/community/PublicProfileBottomSheet.tsx
//
// The sheet that opens when a username is tapped anywhere in the app: the
// owner chip on an offer, the leader on a team, a post author. Sizes follow the
// approved public-profile-sheet mockup: a 270 band over the user's own
// background, the identity row on the same side as the profile screen, a 84
// fade so light mode dissolves into the page instead of leaving a grey stripe,
// the hero and role chips, and one full-width close.

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { supabase } from "../../lib/supabaseClient";
import {
  block,
  unblock,
  getBlockedIdSet,
  refreshBlockedIds,
  subscribeBlocks,
} from "../../services/blocks";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import {
  CommunityAuthor,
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
import RankBadge from "../shared/RankBadge";
import BottomSheet from "../shared/BottomSheet";
import UserAvatar from "../profile/UserAvatar";
import AdminRing, { isAdminAccount } from "../shared/AdminIdentity";
import UserName from "../shared/UserName";
import useAccountTypeStyles from "../../hooks/useAccountTypeStyles";
import { getProfileBackground } from "../../constants/profileBackgrounds";
import { fetchTeamTagForUser } from "../../services/teams";
import {
  getAccountTypeBadgeColors,
  getAccountTypeLabelFromStyles,
} from "../../services/accountTypeStyles";
import TeamTagBadge from "../shared/TeamTagBadge";

interface Props {
  visible: boolean;
  author: CommunityAuthor | null;
  onClose: () => void;
}

export default function PublicProfileBottomSheet({ visible, author, onClose }: Props) {
  const { theme } = useTheme();
  useAccountTypeStyles();
  const bottomPadding = useBottomSafeAreaPadding();
  const styles = createStyles(theme);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const myId = useSelector((state: RootState) => state.auth.session?.user?.id ?? null);
  const authorId = author?.id ?? null;
  const authorName = author?.username ?? "العضو";

  const confirmBlock = () => {
    const wasBlocked = isBlocked;
    Alert.alert(
      wasBlocked ? "إلغاء الحظر" : "حظر العضو",
      wasBlocked
        ? "هترجع تشوف منشوراته ورسائله في شات الفريق."
        : "لن ترى منشوراته ولا رسائله في محادثة الفريق، ولن يستطيع الانضمام إلى فريقك. ويمكنك إعادة حسابه من هنا في أي وقت.",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: wasBlocked ? "إلغاء الحظر" : "حظر",
          style: wasBlocked ? "default" : "destructive",
          onPress: () => {
            setBlockBusy(true);
            const run = wasBlocked ? unblock(authorId ?? "") : block(authorId ?? "");
            void run.then((error) => {
              setBlockBusy(false);
              if (error) {
                Toast.show({
                  type: "error",
                  text1: wasBlocked ? "تعذّر إلغاء الحظر" : "تعذّر حظر العضو",
                  text2: "حاول مرة أخرى",
                });
                return;
              }
              setIsBlocked(!wasBlocked);
              Toast.show(
                wasBlocked
                  ? { type: "success", text1: "اتلغى الحظر" }
                  : { type: "success", text1: "اتحظر", text2: "تقدر ترجّعه من هنا أو من الإعدادات" },
              );
            });
          },
        },
      ],
    );
  };
  const [isBlocked, setIsBlocked] = useState(false);
  const [canBlock, setCanBlock] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  useEffect(() => {
    if (!authorId) return;
    setIsBlocked(getBlockedIdSet().has(authorId));
    const unsubscribe = subscribeBlocks(() => setIsBlocked(getBlockedIdSet().has(authorId)));
    void refreshBlockedIds();
    // هل النوع ده ينفع يتحظر؟ القرار من السيرفر (إعداد اللوحة + استثناء الإدارة).
    let alive = true;
    void supabase.rpc("can_block_profile", { p_target: authorId }).then(({ data }) => {
      if (alive) setCanBlock(data === true);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [authorId]);
  const [backgroundFailed, setBackgroundFailed] = useState(false);
  const [teamTag, setTeamTag] = useState<string | null>(null);
  useEffect(() => setBackgroundFailed(false), [author?.id, author?.active_background_id]);
  useEffect(() => {
    let alive = true;
    setTeamTag(null);
    if (!author?.id)
      return () => {
        alive = false;
      };
    void fetchTeamTagForUser(author.id).then((value) => {
      if (alive) setTeamTag(value);
    });
    return () => {
      alive = false;
    };
  }, [author?.id]);

  const communityAccountType = getCommunityAccountType(author?.account_type);
  const accountTypeLabel = communityAccountType
    ? (getAccountTypeLabelFromStyles(communityAccountType) ??
      ACCOUNT_TYPE_LABELS[communityAccountType])
    : "";
  const accountBadgeColors = communityAccountType
    ? getAccountTypeBadgeColors(communityAccountType)
    : null;
  const rank: HokRank | null = author?.rank ? { ...author.rank, rank_key: "community" } : null;
  const heroName =
    allHeroes.find((hero) => String(hero.id) === String(author?.tags?.main_hero_id ?? ""))?.name
      ?.ar ?? null;
  const roles = author?.tags?.roles ?? [];

  // The row under the name holds the rank and the ID; every hero and role chip
  // lives in its own block below the band, so nothing has to fold away.
  const copyId = async () => {
    if (!author?.short_id) return;
    try {
      await Clipboard.setStringAsync(author.short_id);
      Toast.show({ type: "success", text1: "تم نسخ المعرّف", text2: `ID: ${author.short_id}` });
    } catch {
      Toast.show({ type: "error", text1: "تعذر نسخ المعرّف", text2: "حاول مرة أخرى." });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      padding={0}
      handleSpacing={8}
      maxHeightRatio={0.9}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
      >
        {author && (
          <>
            <ImageBackground
              source={
                backgroundFailed
                  ? getProfileBackground(null)
                  : getProfileBackground(author.active_background_id)
              }
              style={styles.profileHeaderContainer}
              imageStyle={styles.profileBackgroundImage}
              resizeMode="cover"
              onError={() => setBackgroundFailed(true)}
            >
              <View style={styles.headerOverlay}>
                <LinearGradient
                  pointerEvents="none"
                  colors={["transparent", "rgba(0,0,0,0.34)", "rgba(0,0,0,0.72)"]}
                  locations={[0, 0.5, 1]}
                  style={styles.identityScrim}
                />
                <LinearGradient
                  pointerEvents="none"
                  colors={["transparent", theme.background]}
                  locations={[0, 1]}
                  style={styles.bottomFade}
                />
                <View style={styles.userInfoContainer}>
                  <AdminRing accountType={author.account_type} radius={35} variant="b">
                    <UserAvatar
                      avatarUri={author.avatar_url}
                      border={null}
                      size={70}
                      showBorder={!isAdminAccount(author.account_type)}
                    />
                  </AdminRing>
                  <View style={styles.userInfoText}>
                    <View style={styles.nameAndBadgeContainer}>
                      {/* الشيت ده بيقعد على صورة وسكريم غامق، فالاسم بياخد نسخة الدارك
                            من جدول ألوان الأنواع في الثيمين — نفس المصدر اللي كل شاشة بتقرأ منه. */}
                      <UserName
                        name={author.username}
                        accountType={author.account_type}
                        surface="image"
                        bold={isAdminAccount(author.account_type)}
                        style={styles.username}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.65}
                      />
                      <TeamTagBadge tag={teamTag} compact />
                      {!!accountTypeLabel && (
                        <Text
                          style={[
                            styles.communityRoleBadge,
                            accountBadgeColors
                              ? {
                                  backgroundColor: accountBadgeColors.bg,
                                  borderColor: accountBadgeColors.bg,
                                  color: accountBadgeColors.fg,
                                }
                              : null,
                          ]}
                        >
                          {accountTypeLabel}
                        </Text>
                      )}
                    </View>
                    {/* One line under the name: rank, team tag, the hero and role
                          chips, then the ID. The ID is the first thing that gives
                          way when the line runs out of room. */}
                    <View style={styles.metaRow}>
                      {rank && (
                        <View style={styles.rankChip}>
                          <RankBadge rank={rank} size={20} />
                          <Text style={styles.subtitleText} numberOfLines={1}>
                            {rank.name_ar}
                          </Text>
                        </View>
                      )}
                      <Pressable
                        style={styles.idContainer}
                        onPress={() => void copyId()}
                        disabled={!author.short_id}
                        accessibilityRole="button"
                        accessibilityLabel="نسخ معرّف المستخدم"
                      >
                        <Ionicons name="copy-outline" size={12} color={theme.onImage} />
                        <Text style={styles.shortId} numberOfLines={1}>
                          {author.short_id ?? "—"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              </View>
            </ImageBackground>

            {(!!heroName || roles.length > 0) && (
              <View style={styles.tagsContainer}>
                {!!heroName && (
                  <View style={styles.tagChip}>
                    <Text style={styles.tagChipText}>{heroName}</Text>
                  </View>
                )}
                {roles.map((role) => (
                  <View key={role} style={styles.tagChip}>
                    <Text style={styles.tagChipText}>{role}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <View style={styles.footerRow}>
        <Pressable onPress={onClose} style={styles.closeButton} accessibilityRole="button">
          <Text style={styles.closeText}>إغلاق</Text>
        </Pressable>
        {myId && authorId && authorId !== myId && (canBlock || isBlocked) ? (
          <Pressable
            onPress={confirmBlock}
            disabled={blockBusy}
            style={[styles.blockButton, isBlocked && styles.unblockButton]}
            accessibilityRole="button"
            accessibilityLabel={isBlocked ? `إلغاء حظر ${authorName}` : `حظر ${authorName}`}
          >
            {blockBusy ? (
              <ActivityIndicator size="small" color={theme.textPrimary} />
            ) : (
              <>
                <Ionicons
                  name={isBlocked ? "checkmark-circle-outline" : "ban-outline"}
                  size={16}
                  color={theme.textPrimary}
                />
                <Text style={styles.blockText}>{isBlocked ? "إلغاء الحظر" : "حظر"}</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    scrollContent: { paddingBottom: 0 },
    profileHeaderContainer: {
      width: "100%",
      height: 240,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    profileBackgroundImage: { resizeMode: "cover" },
    headerOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "flex-end",
      paddingBottom: 14,
    },
    // The identity row stands on this scrim, so it stays dark enough for white
    // type even in light mode, where the fade below washes the band to cream.
    identityScrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: "78%" },
    // The band has to dissolve into the cream page rather than stop on a grey
    // line, but the fade only covers the bottom strip the text does not use.
    bottomFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 30 },
    userInfoContainer: {
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      paddingHorizontal: 20,
      gap: 14,
    },
    userInfoText: { flex: 1, minWidth: 0, alignItems: "flex-end", gap: 4 },
    nameAndBadgeContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      maxWidth: "100%",
    },
    username: {
      fontFamily: APP_FONT.bold,
      fontSize: 24,
      lineHeight: 34,
      color: theme.onImage,
      flexShrink: 1,
      textShadowColor: "rgba(0,0,0,0.65)",
      textShadowOffset: { width: 0, height: 2 },
      textShadowRadius: 10,
    },
    communityRoleBadge: {
      fontFamily: APP_FONT.bold,
      fontSize: 9,
      lineHeight: 12,
      color: theme.onImage,
      backgroundColor: "rgba(20,24,33,0.82)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.4)",
      paddingHorizontal: 4,
      paddingVertical: 0,
      borderRadius: 4,
      overflow: "hidden",
    },
    // A single line that never wraps: chips keep their size, the ID shrinks and
    // drops its text before anything else does.
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      maxWidth: "100%",
      overflow: "hidden",
    },
    // Every chip can give up a little width with an ellipsis, and the ID gives up
    // the most, so nothing is ever sliced down the middle.
    rankChip: { flexDirection: "row-reverse", alignItems: "center", gap: 4, flexShrink: 0 },
    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      paddingHorizontal: 18,
      paddingTop: 12,
    },
    subtitleText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11,
      lineHeight: 18,
      color: theme.onImage,
      flexShrink: 1,
      textShadowColor: "rgba(0,0,0,0.8)",
      textShadowRadius: 4,
    },
    idContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      flexShrink: 0,
      backgroundColor: "rgba(0,0,0,0.72)",
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 7,
    },
    shortId: {
      fontFamily: APP_FONT.regular,
      fontSize: 10.5,
      lineHeight: 16,
      color: theme.onImage,
      writingDirection: "ltr",
      flexShrink: 1,
    },
    tagChip: {
      flexShrink: 0,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.goldRim,
      borderRadius: CHIP.borderRadius,
      paddingHorizontal: CHIP.paddingHorizontal,
      paddingVertical: CHIP.paddingVertical,
    },
    tagChipText: {
      fontFamily: CHIP.fontFamily,
      fontSize: CHIP.fontSize,
      lineHeight: CHIP.lineHeight,
      color: theme.textPrimary,
    },
    footerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      marginHorizontal: 18,
      marginTop: 12,
      marginBottom: 8,
    },
    blockButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      flex: 1,
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.error,
      backgroundColor: theme.surface,
    },
    unblockButton: { borderColor: theme.goldBorder },
    blockText: { fontFamily: APP_FONT.bold, fontSize: 13, color: theme.textPrimary },
    closeButton: {
      flex: 1,
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.goldBorder,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.surface,
    },
    closeText: {
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      lineHeight: 22,
      color: theme.textPrimary,
    },
  });
