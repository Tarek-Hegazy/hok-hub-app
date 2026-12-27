// src/components/heroes/VideoCard.tsx

import React, { useMemo } from "react";
import { formatNumber } from "../../lib/format";
import { View, Text, StyleSheet, TouchableOpacity, ImageBackground } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";
import { GuideVideo } from "../../store/slices/heroesSlice";

import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPE, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { localizedText } from "./heroData";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  video: GuideVideo;
  onPress: (videoId: string) => void;
}

export default function VideoCard({ video, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const videoViews = useSelector((state: RootState) => state.videoViews.views);

  const videoId = typeof video.youtubeId === "string" ? video.youtubeId.trim() : "";
  const viewCount = videoId ? videoViews[videoId] || 0 : 0;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.card}
      disabled={!videoId}
      onPress={() => {
        if (videoId) onPress(videoId);
      }}
    >
      {videoId ? (
        <ImageBackground
          source={{
            uri: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
          }}
          style={styles.thumbnail}
          imageStyle={styles.thumbnailImage}
        >
          <View style={styles.playOverlay}>
            <Ionicons name="play-circle" size={42} color="rgba(255,255,255,0.95)" />
          </View>
        </ImageBackground>
      ) : (
        <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
          <Ionicons name="videocam-outline" size={36} color={theme.textMuted} />
        </View>
      )}

      <View style={styles.infoContainer}>
        <Text style={styles.title} numberOfLines={2}>
          {localizedText(video.title, "فيديو")}
        </Text>

        {/* <Text style={styles.creatorName} numberOfLines={1}>
          {video.channelName || "غير معروف"}
        </Text>
        <Text style={styles.metaText} numberOfLines={1}>
          {viewCount > 0 && ` ${formatNumber(viewCount)} مشاهدة`}
        </Text> */}
        <View style={styles.metaRow}>
          {!!localizedText(video.channelName) && (
            <Text style={styles.creatorName}>{localizedText(video.channelName)}</Text>
          )}

          {!!viewCount && <Text style={styles.metaText}>{formatNumber(viewCount)} مشاهدة</Text>}
        </View>
        {!videoId && <Text style={styles.noLinkNotice}>رابط الفيديو لم يُضف بعد</Text>}
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row-reverse",
      alignItems: "center",

      backgroundColor: theme.surface,

      borderRadius: RADIUS.card,

      borderWidth: BORDER.hairline,
      borderColor: theme.border,

      padding: 10,
    },

    thumbnail: {
      width: 130,
      height: 76,
      borderRadius: RADIUS.md,

      justifyContent: "center",
      alignItems: "center",

      backgroundColor: theme.surface,

      borderWidth: BORDER.hairline,
      borderColor: theme.border,

      marginLeft: 12,

      overflow: "hidden",
    },
    thumbnailPlaceholder: { justifyContent: "center", alignItems: "center" },

    thumbnailImage: {
      resizeMode: "cover",
    },

    playOverlay: {
      width: 46,
      height: 46,

      borderRadius: RADIUS.pill,

      backgroundColor: "rgba(0,0,0,0.35)",

      justifyContent: "center",
      alignItems: "center",
    },

    infoContainer: {
      flex: 1,
      justifyContent: "center",
    },

    title: {
      ...TYPOGRAPHY.caption,

      // عنوان الفيديو هو النص الغالب على الكارت: درجة فوق اسم القناة على
      // مقياس التايب، بولد، وبلون النص الأساسي.
      fontSize: TYPE.sub,

      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,

      // محاذاة النص بس: عنوان الفيديو يبدأ من اليمين جوه مساحته. الصورة
      // مكانها ومقاسات الكارت زي ما هي (طلب طارق ٢٧ ديسمبر).
      textAlign: "right",
      writingDirection: "rtl",
    },

    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginTop: 6,
    },

    creatorName: {
      ...TYPOGRAPHY.caption,

      // درجتين فوق الكابشن على مقياس التايب (TYPE.body)، وبولد.
      fontSize: TYPE.body,
      fontFamily: APP_FONT.bold,

      // أزرق الماية: توكن channelBlue — فاتح في الغامق، وأغمق في الفاتح
      // عشان يفضل مقروء على الكريمي. اتغيّر من الدهبي عشان ميتلخبطش مع
      // اسم الأدمن في الأحداث.
      color: theme.channelBlue,

      marginTop: 4,

      textAlign: "right",
      writingDirection: "rtl",
    },
    noLinkNotice: { ...TYPOGRAPHY.chip, color: theme.warning, marginTop: 6 },
    metaText: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,

      marginTop: 4,
    },
  });
