// src/components/profile/UserProfileHeader.tsx

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { Profile } from "../../store/slices/profileSlice";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { RootState } from "../../store/store";

// ١. ✨ استيراد المكونات الجديدة التي سنستخدمها
import GradientText from "../shared/GradientText";
import UserAvatar from "./UserAvatar";
import RankBadge from "../shared/RankBadge";
import { ACCOUNT_TYPE_LABELS, getAccountTypeNameColors, getCommunityAccountType } from "../../constants/communityRoles";
import { getProfileBackground } from "../../constants/profileBackgrounds";
import { countryLabel } from "../../constants/countries";


// ٢. ✨ تحديث الـ Props لتستقبل كل دوال الضغط
interface Props {
  profile: Profile;
  theme: ThemeColors;
  onAvatarPress: () => void;
  onUsernamePress: () => void;
  onTagsPress: () => void;
  onSettingsPress: () => void;
  onBackgroundPress: () => void;
  onCopyId: () => void; // ✨ أضف هذا السطر
}

export default function UserProfileHeader({
  profile,
  theme,
  onAvatarPress,
  onUsernamePress,
  onTagsPress,
  onSettingsPress,
  onBackgroundPress,
  onCopyId,
}: Props) {
  const styles = createStyles(theme);
  // --- ٣. ✨ سحب كل بيانات المتجر من Redux ---
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const highestRank = useSelector((state: RootState) =>
    state.ranks.items.find((rank) => rank.id === profile.highest_rank_id),
  );

  // --- ٤. ✨ تطبيق منطق العرض الذي وصفته أنت ---
  const favoriteHero = allHeroes.find(
    (hero) => hero.id === profile.tags?.main_hero_id,
  );
  // --- ٥. ✨ تجهيز البيانات للواجهة مع الحالات الاحتياطية ---
  const backgroundSource = getProfileBackground(profile.active_background_id);
  const communityAccountType = getCommunityAccountType(profile.account_type);
  const usernameColors = communityAccountType
    ? getAccountTypeNameColors(communityAccountType, theme.textPrimary === "#FFFFFF")
    : [theme.textPrimary];
  const usernameFont = APP_FONT.bold;
  return (
    <View style={styles.profileHeaderRoot}>
      <ImageBackground
        source={backgroundSource}
        style={styles.profileHeaderContainer}
        imageStyle={styles.profileBackgroundImage}
        resizeMode="cover"
      >
        <View style={styles.headerOverlay}>
          <LinearGradient
            pointerEvents="none"
            colors={["transparent", "rgba(0,0,0,0.28)", "rgba(0,0,0,0.62)"]}
            locations={[0, 0.55, 1]}
            style={styles.identityScrim}
          />
          <LinearGradient
            pointerEvents="none"
            colors={["transparent", theme.backgroundSecondary, theme.background]}
            locations={[0, 0.58, 1]}
            style={styles.bottomFade}
          />
          <TouchableOpacity style={styles.settingsIcon} onPress={onSettingsPress}>
            <Ionicons name="settings-outline" size={26} color={theme.onImage} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.editBackgroundIcon}
            onPress={onBackgroundPress}
          >
            <Ionicons name="pencil-outline" size={20} color={theme.onImage} />
          </TouchableOpacity>

          <View style={styles.userInfoContainer}>
          {/* ٦. ✨ استخدام مكون UserAvatar الجديد لعرض الصورة والإطار */}
          <TouchableOpacity onPress={onAvatarPress}>
            <UserAvatar
              avatarUri={profile.avatar_url}
              border={null}
              size={70}
            />
          </TouchableOpacity>

            <View style={styles.userInfoText}>
            <TouchableOpacity onPress={onUsernamePress}>
              <View style={styles.nameAndBadgeContainer}>
                {/* ٧. ✨ استخدام مكون GradientText لعرض الاسم باللون والخط المخصص */}
                {communityAccountType ? (
                  <GradientText
                    colors={usernameColors}
                    style={[styles.username, { fontFamily: usernameFont }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                  >
                    {profile.username}
                  </GradientText>
                ) : (
                  <View style={styles.usernamePill}>
                    <Text
                      style={[styles.username, styles.usernameOnPill, { fontFamily: usernameFont }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.65}
                    >
                      {profile.username}
                    </Text>
                  </View>
                )}
                {communityAccountType && <Text style={styles.communityRoleBadge}>{ACCOUNT_TYPE_LABELS[communityAccountType]}</Text>}

              </View>
            </TouchableOpacity>

            {/* ✨✨✨ أضف هذا الجزء بالكامل هنا ✨✨✨ */}
            <View style={styles.rankAndIdRow}>
              {highestRank && (
                <View
                  style={styles.rankBadge}
                  accessibilityLabel={`أعلى رانك: ${highestRank.name_ar}`}
                >
                  <RankBadge rank={highestRank} size={22} />
                  <Text style={styles.rankBadgeText}>{highestRank.name_ar}</Text>
                </View>
              )}
            <TouchableOpacity style={styles.idContainer} onPress={onCopyId}>
              <Ionicons
                name="copy-outline"
                size={14}
                color={theme.onImage}
              />
              <Text style={styles.shortId}>ID: {profile.short_id}</Text>
            </TouchableOpacity>
            </View>
            {/* --- نهاية الجزء المضاف --- */}

            </View>
          </View>
        </View>
      </ImageBackground>
      <TouchableOpacity onPress={onTagsPress} style={styles.tagsSection}>
        <View style={styles.tagsContainer}>
          {profile.country ? (
            <View style={[styles.tagChip, styles.countryChip]}>
              <Text style={[styles.tagChipText, styles.countryChipText]}>{countryLabel(profile.country)}</Text>
            </View>
          ) : null}
          {favoriteHero && (
            <View style={styles.tagChip}>
              <Text style={styles.tagChipText}>{favoriteHero.name?.ar}</Text>
            </View>
          )}
          {profile.tags?.roles?.map((role) => (
            <View key={role} style={styles.tagChip}>
              <Text style={styles.tagChipText}>{role}</Text>
            </View>
          ))}
        </View>
      </TouchableOpacity>
    </View>
  );
}

// الستايلات كما هي بدون أي تغيير
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    profileHeaderRoot: {
      backgroundColor: theme.background,
      paddingBottom: 8,
      overflow: "hidden",
    },
    profileHeaderContainer: {
      width: "100%",
      height: 270,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    profileBackgroundImage: { resizeMode: "cover" },
    headerOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "flex-end",
      paddingBottom: 18,
    },
    identityScrim: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: "72%",
    },
    bottomFade: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: 42,
    },
    userInfoContainer: {
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      paddingHorizontal: 20,
      paddingBottom: 0,
    },
    avatar: {
      width: 70,
      height: 70,
      borderRadius: 35,
      borderWidth: 2,
      borderColor: theme.primary,
      marginLeft: 15,
      overflow: "hidden",
    },
    userInfoText: { flex: 1, alignItems: "flex-end" },
    nameAndBadgeContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      // marginBottom: 5,
    },
    idContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgba(0,0,0,0.72)",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    shortId: {
      ...TYPOGRAPHY.caption,
      color: theme.onImage,
      marginLeft: 6,
    },
    usernamePill: {
      backgroundColor: "rgba(0,0,0,0.55)",
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 4,
      flexShrink: 1,
    },
    usernameOnPill: { color: "#FFFFFF" },
    username: {
      ...TYPOGRAPHY.h2,
      color: theme.onImage,
      flexShrink: 1,
    },
    communityRoleBadge: { ...TYPOGRAPHY.caption, fontSize: 10, lineHeight: 14, color: theme.onImage, backgroundColor: "rgba(20,24,33,0.78)", paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, overflow: "hidden", fontWeight: "700", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.35)" },
    rankBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      marginRight: 8,
      maxWidth: 140,
    },
    rankBadgeText: { ...TYPOGRAPHY.caption, color: theme.onImage, flexShrink: 1 },
    tagsSection: { paddingHorizontal: 16, paddingTop: 2, marginTop: -4 },
    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 4,
    },
    tagChip: {
      backgroundColor: theme.surfaceElevated,
      borderRadius: 15,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    countryChip: { borderWidth: 1, borderColor: "rgba(204,156,83,0.45)", backgroundColor: "rgba(204,156,83,0.12)" },
    countryChipText: { color: theme.primary, fontFamily: APP_FONT.semibold },
    tagChipText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    settingsIcon: {
      position: "absolute",
      top: 14,
      right: 16,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(0,0,0,0.45)",
      alignItems: "center",
      justifyContent: "center",
    },
    editBackgroundIcon: {
      position: "absolute",
      top: 14,
      left: 16,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(0,0,0,0.45)",
      alignItems: "center",
      justifyContent: "center",
    },
  });
