// src/components/profile/UserProfileHeader.tsx
//
// The profile band: the user's own background image, the identity scrim and
// bottom fade over it, the avatar, the name with its account badge, and the
// rank and ID pills. Sizes follow the approved profile mockup.

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { Profile } from "../../store/slices/profileSlice";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors, isDarkTheme } from "../../theme/theme";
import { RootState } from "../../store/store";

import UserName from "../shared/UserName";
import { isAdminAccount } from "../shared/AdminIdentity";
import UserAvatar from "./UserAvatar";
import RankBadge from "../shared/RankBadge";
import {
  ACCOUNT_TYPE_LABELS,
  getAccountTypeDisplayLabel,
  getAccountTypeNameColors,
  getCommunityAccountType,
} from "../../constants/communityRoles";
import { getAccountTypeLabelFromStyles } from "../../services/accountTypeStyles";
import { getProfileBackground } from "../../constants/profileBackgrounds";
import { IMAGE_TOP_FADE } from "../../theme/layout";
import useAccountTypeStyles from "../../hooks/useAccountTypeStyles";

interface Props {
  profile: Profile;
  theme: ThemeColors;
  onAvatarPress: () => void;
  onUsernamePress: () => void;
  onTagsPress: () => void;
  onSettingsPress: () => void;
  onBackgroundPress: () => void;
  onCopyId: () => void;
  // A guest sees the same band, with the same shape, minus the controls that
  // only make sense for an account.
  editable?: boolean;
  /** للزائر: زرار دخول صغير جنب الاسم على نفس الصف. */
  onSignIn?: () => void;
}

/** لون HEX + شفافية → rgba، عشان تدريج اللايت يطلع من حبر الثيم نفسه. */
function colorWithAlpha(color: string, alpha: number): string {
  const hex = color.match(/^#([\da-f]{6})$/i)?.[1];
  if (!hex) return color;
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return `rgba(${red},${green},${blue},${alpha})`;
}

export default function UserProfileHeader({
  profile,
  theme,
  onAvatarPress,
  onUsernamePress,
  onSettingsPress,
  onBackgroundPress,
  onCopyId,
  editable = true,
  onSignIn,
}: Props) {
  const { height: windowHeight } = useWindowDimensions();
  useAccountTypeStyles();
  const darkMode = isDarkTheme(theme);
  // The mockup sizes the band from the viewport (100vh - 576, clamped), so the
  // page keeps the same shape on a tall phone instead of stretching the art.
  const bandHeight = Math.max(200, Math.min(290, windowHeight - 610));
  const styles = createStyles(theme, bandHeight);
  const highestRank = useSelector((state: RootState) =>
    state.ranks.items.find((rank) => rank.id === profile.highest_rank_id),
  );

  const backgroundSource = getProfileBackground(profile.active_background_id);
  const communityAccountType = getCommunityAccountType(profile.account_type);
  // بادج نوع الحساب: الاسم العربي من الداتابيز (label_ar) لأي نوع، بما فيهم أي
  // نوع جديد بيتضاف من لوحة الصلاحيات. «عادي» مابياخدش بادج زي الأول.
  const accountTypeBadge = (() => {
    const raw = String(profile.account_type ?? "")
      .trim()
      .toUpperCase();
    if (!raw || raw === "USER") return null;
    return (
      getAccountTypeLabelFromStyles(raw) ??
      (communityAccountType
        ? ACCOUNT_TYPE_LABELS[communityAccountType]
        : getAccountTypeDisplayLabel(raw))
    );
  })();
  const adminIdentity = isAdminAccount(profile.account_type);
  // الشريط واقف على صورة وسكريم غامق في الوضعين، فلون الاسم لازم ييجي من
  // نسخة الصور (الدارك) حتى في اللايت — ألوان اللايت (#805600 بنّي) بتغرق هنا.
  const usernameColors = communityAccountType
    ? getAccountTypeNameColors(communityAccountType, true)
    : [theme.onImage];
  // الاسم بياخد لون نوع الحساب من الجدول زي أي اسم تاني في التطبيق؛
  // الأدمن بس بيزيد وزن الخط والظل عشان الاسم واقف على الصورة.
  const adminNameStyle = adminIdentity
    ? {
        color: adminIdentity ? (darkMode ? theme.primary : theme.onImageGold) : usernameColors[0],
        fontFamily: APP_FONT.bold,
        textShadowColor: "rgba(0,0,0,0.85)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 6,
      }
    : null;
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
          {/* These sit on artwork, so they darken in both modes: the band reads
              the same on a bright default art and on a dark one, and the
              identity row always lands on the dark part of the gradient. */}
          {/* خط ١px بلون الثيم بس — مفيش أي تدريج أو تغميق على الصورة. */}
          <View pointerEvents="none" style={styles.topScrim} />
          <LinearGradient
            pointerEvents="none"
            colors={["transparent", "rgba(0,0,0,0.34)", "rgba(0,0,0,0.76)"]}
            locations={[0, 0.5, 1]}
            style={styles.identityScrim}
          />
          <LinearGradient
            pointerEvents="none"
            colors={["transparent", "rgba(0,0,0,0.26)", theme.background]}
            locations={[0, 0.55, 1]}
            style={styles.bottomFade}
          />

          {editable && (
            <TouchableOpacity
              style={styles.settingsIcon}
              onPress={onSettingsPress}
              accessibilityRole="button"
              accessibilityLabel="تعديل معلومات اللعب"
            >
              <Ionicons name="settings-outline" size={20} color={theme.onImage} />
            </TouchableOpacity>
          )}
          {editable && (
            <TouchableOpacity
              style={styles.editBackgroundIcon}
              onPress={onBackgroundPress}
              accessibilityRole="button"
              accessibilityLabel="تغيير الخلفية"
            >
              <Ionicons name="pencil-outline" size={18} color={theme.onImage} />
            </TouchableOpacity>
          )}

          <View style={styles.avatarGlow} pointerEvents="none" />

          <View style={styles.userInfoContainer}>
            <TouchableOpacity onPress={onAvatarPress} style={styles.avatarRing}>
              <UserAvatar
                avatarUri={profile.avatar_url}
                border={null}
                size={72}
                showBorder={false}
              />
            </TouchableOpacity>

            <View style={styles.userInfoText}>
              <TouchableOpacity onPress={onUsernamePress}>
                <View style={styles.nameAndBadgeContainer}>
                  {/* الاسم من المكوّن المشترك الوحيد؛ الظل والوزن للأدمن بس
                      لأنه واقف على صورة. */}
                  <UserName
                    name={profile.username}
                    accountType={profile.account_type}
                    surface="image"
                    bold={adminIdentity}
                    style={[
                      styles.username,
                      { fontFamily: usernameFont },
                      adminIdentity ? adminNameStyle : null,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                  />
                  {accountTypeBadge && (
                    <Text style={styles.communityRoleBadge}>{accountTypeBadge}</Text>
                  )}
                  {onSignIn ? (
                    <TouchableOpacity
                      onPress={onSignIn}
                      style={styles.signInPill}
                      accessibilityRole="button"
                      accessibilityLabel="تسجيل الدخول"
                    >
                      <Ionicons name="log-in-outline" size={13} color={theme.onPrimaryFill} />
                      <Text style={styles.signInPillText}>تسجيل الدخول</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </TouchableOpacity>

              <View style={styles.rankAndIdRow}>
                {highestRank && (
                  <View
                    style={styles.rankBadge}
                    accessibilityLabel={`أعلى تصنيف: ${highestRank.name_ar}`}
                  >
                    <RankBadge rank={highestRank} size={16} />
                    <Text style={styles.rankBadgeText}>{highestRank.name_ar}</Text>
                  </View>
                )}
                <TouchableOpacity style={styles.idContainer} onPress={onCopyId}>
                  <Ionicons name="copy-outline" size={12} color={theme.onImageMuted} />
                  <Text style={styles.shortId}>ID: {profile.short_id ?? "—"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </ImageBackground>
    </View>
  );
}

const createStyles = (theme: ThemeColors, bandHeight: number) =>
  StyleSheet.create({
    profileHeaderRoot: {
      backgroundColor: theme.background,
      overflow: "hidden",
    },
    profileHeaderContainer: {
      width: "100%",
      height: bandHeight,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    profileBackgroundImage: { resizeMode: "cover" },
    headerOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "flex-end",
      paddingBottom: 20,
    },
    topScrim: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: 1,
      backgroundColor: theme.goldBorder,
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
      height: 84,
    },
    avatarGlow: {
      position: "absolute",
      bottom: -30,
      right: -10,
      width: 190,
      height: 190,
      borderRadius: 95,
      backgroundColor: "rgba(204,156,83,0.14)",
    },
    userInfoContainer: {
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      paddingHorizontal: 20,
      gap: 15,
    },
    adminHalo: {
      position: "absolute",
      width: 92,
      height: 92,
      borderRadius: 46,
      top: -6,
      right: -6,
    },
    avatarRing: {
      width: 80,
      height: 80,
      borderRadius: 40,
      borderWidth: 2,
      borderColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(204,156,83,0.14)",
    },
    userInfoText: { flex: 1, minWidth: 0, alignItems: "flex-end", gap: 7 },
    nameAndBadgeContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    username: {
      fontSize: 25,
      lineHeight: 29,
      color: theme.onImage,
      flexShrink: 1,
      textShadowColor: "rgba(0,0,0,0.6)",
      textShadowOffset: { width: 0, height: 2 },
      textShadowRadius: 10,
    },
    communityRoleBadge: {
      fontFamily: APP_FONT.semibold,
      fontSize: 10,
      lineHeight: 16,
      color: theme.onImageGold,
      backgroundColor: "rgba(20,16,10,0.72)",
      borderWidth: 1,
      borderColor: "rgba(231,194,122,0.45)",
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: 6,
      overflow: "hidden",
    },
    signInPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      height: 26,
      borderRadius: 999,
      backgroundColor: theme.primaryFill,
    },
    signInPillText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11.5,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    rankAndIdRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    rankBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      maxWidth: 150,
      // A dark glass, not a theme surface: these pills sit on artwork, so they
      // must read the same in both modes.
      backgroundColor: "rgba(20,16,10,0.55)",
      borderWidth: 1,
      borderColor: "rgba(204,156,83,0.45)",
      paddingHorizontal: 8,
      paddingVertical: 1,
      borderRadius: 8,
    },
    rankBadgeText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      lineHeight: 20,
      color: theme.onImageCream,
      flexShrink: 1,
    },
    idContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: "rgba(0,0,0,0.62)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.10)",
      paddingHorizontal: 9,
      paddingVertical: 2,
      borderRadius: 8,
      direction: "ltr",
    },
    shortId: {
      ...TYPOGRAPHY.caption,
      fontSize: 11,
      lineHeight: 18,
      color: theme.onImageCreamDim,
      fontFamily: APP_FONT.regular,
    },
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
