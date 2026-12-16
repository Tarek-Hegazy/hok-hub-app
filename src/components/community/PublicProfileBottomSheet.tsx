import React, { useEffect, useState } from "react";
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import { CommunityAuthor, getAccountTypeNameColors, getAccessibleNameColors, getCommunityAccountType, ACCOUNT_TYPE_LABELS } from "../../constants/communityRoles";
import { HokRank } from "../../constants/ranks";
import { useTheme } from "../../context/ThemeContext";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import GradientText from "../shared/GradientText";
import RankBadge from "../shared/RankBadge";
import ToastAwareModal from "../shared/ToastAwareModal";
import UserAvatar from "../profile/UserAvatar";
import { getProfileBackground } from "../../constants/profileBackgrounds";
import { countryLabel } from "../../constants/countries";
import { fetchProfileCountry } from "../../services/profileExtras";
import { fetchTeamTagForUser } from "../../services/teams";
import TeamTagBadge from "../shared/TeamTagBadge";

interface Props { visible: boolean; author: CommunityAuthor | null; onClose: () => void }


export default function PublicProfileBottomSheet({ visible, author, onClose }: Props) {
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const styles = createStyles(theme, bottomPadding);
  const [backgroundFailed, setBackgroundFailed] = useState(false);
  const [country, setCountry] = useState<string | null>(null);
  const [teamTag, setTeamTag] = useState<string | null>(null);
  useEffect(() => setBackgroundFailed(false), [author?.id, author?.active_background_id]);
  useEffect(() => {
    let alive = true;
    setCountry(null);
    setTeamTag(null);
    if (!author?.id) return () => { alive = false; };
    // البلد جاية من الـ view لو موجودة، وإلا بنقراها من profiles
    if (!author.country) {
      void fetchProfileCountry(author.id).then((value) => { if (alive) setCountry(value); });
    }
    void fetchTeamTagForUser(author.id).then((value) => { if (alive) setTeamTag(value); });
    return () => { alive = false; };
  }, [author?.id]);

  const accountType = String(author?.account_type ?? "USER").toUpperCase();
  const isNonUserRole = accountType !== "USER";
  const communityAccountType = getCommunityAccountType(accountType);
  const accountTypeLabel = communityAccountType ? ACCOUNT_TYPE_LABELS[communityAccountType] : "";
  const usernameFont = APP_FONT.bold;
  const rank: HokRank | null = author?.rank ? { ...author.rank, rank_key: "community" } : null;
  const usernameColors = communityAccountType
    ? getAccountTypeNameColors(communityAccountType, theme.textPrimary === "#FFFFFF")
    : [theme.textPrimary];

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
                  <LinearGradient pointerEvents="none" colors={["transparent", "rgba(0,0,0,0.28)", "rgba(0,0,0,0.62)"]} locations={[0, 0.55, 1]} style={styles.identityScrim} />
                  <LinearGradient pointerEvents="none" colors={["transparent", theme.backgroundSecondary, theme.background]} locations={[0, 0.58, 1]} style={styles.bottomFade} />
                  <View style={styles.userInfoContainer}>
                    <UserAvatar avatarUri={author.avatar_url} border={null} size={70} />
                    <View style={styles.userInfoText}>
                      <View style={styles.nameAndBadgeContainer}>
                        {usernameColors.length > 1
                          ? <GradientText colors={usernameColors} style={[styles.username, { fontFamily: usernameFont }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{author.username}</GradientText>
                          : (
                            <View style={styles.usernamePill}>
                              <Text style={[styles.username, styles.usernameOnPill, { fontFamily: usernameFont }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{author.username}</Text>
                            </View>
                          )}
                        {isNonUserRole && <Text style={styles.communityRoleBadge}>{accountTypeLabel}</Text>}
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

              <View style={styles.tagsSection}>
                <View style={styles.tagsContainer}>
                  {(author.country ?? country) ? (
                    <View style={[styles.tagChip, styles.countryChip]}>
                      <Text style={[styles.tagChipText, styles.countryChipText]}>{countryLabel(author.country ?? country)}</Text>
                    </View>
                  ) : null}
                  {author.favorite_hero?.name?.ar && <View style={styles.tagChip}><Text style={styles.tagChipText}>{author.favorite_hero.name.ar}</Text></View>}
                  {author.tags?.roles?.map((role) => <View key={role} style={styles.tagChip}><Text style={styles.tagChipText}>{role}</Text></View>)}
                </View>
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
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { width: "100%", maxHeight: "90%", backgroundColor: theme.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden", paddingBottom: bottom },
  handle: { alignSelf: "center", width: 42, height: 4, borderRadius: 4, backgroundColor: theme.border, marginTop: 10, marginBottom: 4 },
  scrollContent: { paddingBottom: 14 },
  profileHeaderContainer: { width: "100%", height: 270, backgroundColor: theme.surface, overflow: "hidden" },
  profileBackgroundImage: { resizeMode: "cover" },
  headerOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: "flex-end", paddingBottom: 18 },
  identityScrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: "72%" },
  bottomFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 42 },
  userInfoContainer: { flexDirection: "row-reverse", alignItems: "flex-end", paddingHorizontal: 20 },
  userInfoText: { flex: 1, alignItems: "flex-end" },
  nameAndBadgeContainer: { flexDirection: "row-reverse", alignItems: "center", flexWrap: "nowrap", gap: 6 },
  username: { ...TYPOGRAPHY.h2, flexShrink: 1, fontFamily: APP_FONT.bold, color: theme.onImage },
  usernamePill: { backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 4, flexShrink: 1 },
  usernameOnPill: { color: "#FFFFFF" },
  communityRoleBadge: { ...TYPOGRAPHY.caption, fontSize: 10, lineHeight: 14, color: theme.onImage, backgroundColor: "rgba(20,24,33,0.82)", paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, overflow: "hidden", fontWeight: "700", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.4)" },
  subtitleRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5, marginTop: 3 },
  subtitleText: { ...TYPOGRAPHY.caption, color: theme.onImage, textShadowColor: "rgba(0,0,0,0.8)", textShadowRadius: 4 },
  idContainer: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(0,0,0,0.72)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginTop: 6 },
  shortId: { ...TYPOGRAPHY.caption, color: theme.onImage, marginLeft: 6 },
  tagsSection: { paddingHorizontal: 16, paddingTop: 2, marginTop: -4 },
  tagsContainer: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 4 },
  tagChip: { backgroundColor: theme.surfaceElevated, borderRadius: 15, paddingHorizontal: 8, paddingVertical: 3 },
  tagChipText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  countryChip: { borderWidth: 1, borderColor: "rgba(204,156,83,0.45)", backgroundColor: "rgba(204,156,83,0.12)" },
  countryChipText: { color: theme.primary, fontFamily: APP_FONT.semibold },
  closeButton: { marginHorizontal: 18, marginTop: 12, paddingVertical: 12, alignItems: "center", backgroundColor: theme.surfaceElevated, borderRadius: 12 },
  closeText: { ...TYPOGRAPHY.body, color: theme.textPrimary, fontWeight: "700" },
});
