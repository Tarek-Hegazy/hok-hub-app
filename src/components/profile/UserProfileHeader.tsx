// src/components/profile/UserProfileHeader.tsx

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { Profile } from "../../store/slices/profileSlice";
import { AppNavigationProp } from "../../navigation/types";
import { APP_FONT, APP_FONT_ALIASES, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { RootState } from "../../store/store";

// ١. ✨ استيراد المكونات الجديدة التي سنستخدمها
import GradientText from "../shared/GradientText";
import UserAvatar from "./UserAvatar";

const defaultBackground = require("../../assets/images/heroes.jpg");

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
  const navigation = useNavigation<AppNavigationProp>();
  const styles = createStyles(theme);
  // ✨✨✨ أضف هذا الـ console.log هنا ✨✨✨
  console.log("--- DEBUGGING AVATAR ---");
  console.log("Profile object received in header:", profile);
  console.log("Avatar URL being passed:", profile.avatar_url);
  console.log("--------------------------");
  // --- نهاية الجزء المضاف ---
  // --- ٣. ✨ سحب كل بيانات المتجر من Redux ---
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const { allBackgrounds } = useSelector(
    (state: RootState) => state.backgrounds,
  );
  const { allColors } = useSelector((state: RootState) => state.colors);
  const { allFonts } = useSelector((state: RootState) => state.fonts);
  const { allBorders } = useSelector((state: RootState) => state.borders);

  // ✨✨✨ أضف هذا الـ console.log هنا ✨✨✨
  const LOADED_FONTS = [
    APP_FONT.regular,
    APP_FONT.medium,
    APP_FONT.semibold,
    APP_FONT.bold,
    ...Object.keys(APP_FONT_ALIASES),
  ];

  console.log("-----------------------------");
  // --- نهاية الجزء المضاف ---
  // --- ٤. ✨ تطبيق منطق العرض الذي وصفته أنت ---
  const favoriteHero = allHeroes.find(
    (hero) => hero.id === profile.tags?.main_hero_id,
  );
  const activeBackground = allBackgrounds.find(
    (bg) => bg.id === profile.active_background_id,
  );
  const activeColor = allColors.find((c) => c.id === profile.active_color_id);
  const activeFont = allFonts.find((f) => f.id === profile.active_font_id);
  const activeBorder =
    allBorders.find((b) => b.id === profile.active_border_id) ?? null;

  // --- ٥. ✨ تجهيز البيانات للواجهة مع الحالات الاحتياطية ---
  const backgroundSource = activeBackground
    ? { uri: activeBackground.image_url }
    : defaultBackground;
  const usernameColors = activeColor
    ? activeColor.colors
    : [styles.username.color];
  const usernameFont =
    activeFont && LOADED_FONTS.includes(activeFont.font_family)
      ? activeFont.font_family
      : APP_FONT.bold; // ◀️ استخدام APP_FONT.bold كبديل آمن دائمًا
  const borderUri = activeBorder ? activeBorder.image_url : null;
  const ageBadgeColor = profile.gender === "male" ? theme.primary : "#FF69B4";

  return (
    <ImageBackground
      source={backgroundSource}
      style={styles.profileHeaderContainer}
    >
      <View style={styles.headerOverlay}>
        <TouchableOpacity style={styles.settingsIcon} onPress={onSettingsPress}>
          <Ionicons name="settings-outline" size={26} color="#FFF" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.editBackgroundIcon}
          onPress={onBackgroundPress}
        >
          <Ionicons name="pencil-outline" size={20} color="#FFF" />
        </TouchableOpacity>

        <View style={styles.userInfoContainer}>
          {/* ٦. ✨ استخدام مكون UserAvatar الجديد لعرض الصورة والإطار */}
          <TouchableOpacity onPress={onAvatarPress}>
            <UserAvatar
              avatarUri={profile.avatar_url}
              border={activeBorder}
              size={70}
            />
          </TouchableOpacity>

          <View style={styles.userInfoText}>
            <TouchableOpacity onPress={onUsernamePress}>
              <View style={styles.nameAndBadgeContainer}>
                {/* ٧. ✨ استخدام مكون GradientText لعرض الاسم باللون والخط المخصص */}
                <GradientText
                  colors={usernameColors}
                  style={[styles.username, { fontFamily: usernameFont }]}
                >
                  {profile.username}
                </GradientText>

                {profile.age && (
                  <View
                    style={[
                      styles.ageBadge,
                      { backgroundColor: ageBadgeColor },
                    ]}
                  >
                    <Text style={styles.ageBadgeText}>{profile.age}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>

            {/* ✨✨✨ أضف هذا الجزء بالكامل هنا ✨✨✨ */}
            <TouchableOpacity style={styles.idContainer} onPress={onCopyId}>
              <Ionicons
                name="copy-outline"
                size={14}
                color={theme.textPrimary}
              />
              <Text style={styles.shortId}>ID: {profile.short_id}</Text>
            </TouchableOpacity>
            {/* --- نهاية الجزء المضاف --- */}

            <TouchableOpacity onPress={onTagsPress}>
              <View style={styles.tagsContainer}>
                {favoriteHero && (
                  <View style={styles.tagChip}>
                    <Text style={styles.tagChipText}>
                      {favoriteHero.name?.ar}
                    </Text>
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
        </View>
      </View>
    </ImageBackground>
  );
}

// الستايلات كما هي بدون أي تغيير
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    profileHeaderContainer: {
      height: 220,
      backgroundColor: theme.surface,
      marginTop: -30,
    },
    headerOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "flex-end",
    },
    userInfoContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 20,
      // paddingBottom: 20,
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
      // marginTop: 4,
      // marginBottom: 8,
      backgroundColor: "rgba(0,0,0,0.3)",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 4,
    },
    shortId: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      marginLeft: 6,
    },
    username: {
      ...TYPOGRAPHY.h2,
      color: "#FFF",
      textShadowColor: "rgba(0, 0, 0, 0.75)",
      textShadowOffset: { width: -1, height: 1 },
      textShadowRadius: 10,
    },
    ageBadge: {
      borderRadius: 4,
      paddingHorizontal: 4,
      paddingVertical: 0,
      marginRight: 10,
      justifyContent: "center",
      alignItems: "center",
    },
    ageBadgeText: {
      ...TYPOGRAPHY.caption,
      color: "#FFF",
      fontFamily: APP_FONT.bold,
    },
    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      marginTop: 5,
    },
    tagChip: {
      backgroundColor: "rgba(255,255,255,0.2)",
      borderRadius: 15,
      paddingHorizontal: 10,
      paddingVertical: 4,
      marginRight: 5,
      marginBottom: 5,
    },
    tagChipText: { ...TYPOGRAPHY.caption, color: "#FFF" },
    settingsIcon: { position: "absolute", top: 50, right: 20 },
    editBackgroundIcon: {
      position: "absolute",
      top: 50,
      left: 20,
      backgroundColor: "rgba(0,0,0,0.4)",
      padding: 6,
      borderRadius: 20,
    },
  });
