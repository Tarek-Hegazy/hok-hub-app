// src/components/heroes/VideoCard.tsx

import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";
import { GuideVideo } from "../../store/slices/heroesSlice";

import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { SHADOWS } from "../../theme/shadows";
import { localizedText } from "./heroData";

interface Props {
  video: GuideVideo;
  onPress: (videoId: string) => void;
}

export default function VideoCard({ video, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const videoViews = useSelector((state: RootState) => state.videoViews.views);

  const viewCount = video.youtubeId ? videoViews[video.youtubeId] || 0 : 0;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.card}
      onPress={() => onPress(video.youtubeId || "")}
    >
      <ImageBackground
        source={{
          uri: `https://img.youtube.com/vi/${video.youtubeId}/mqdefault.jpg`,
        }}
        style={styles.thumbnail}
        imageStyle={styles.thumbnailImage}
      >
        <View style={styles.playOverlay}>
          <Ionicons
            name="play-circle"
            size={42}
            color="rgba(255,255,255,0.95)"
          />
        </View>
      </ImageBackground>

      <View style={styles.infoContainer}>
        <Text style={styles.title} numberOfLines={2}>
          {localizedText(video.title)}
        </Text>

        {/* <Text style={styles.creatorName} numberOfLines={1}>
          {video.channelName || "غير معروف"}
        </Text>
        <Text style={styles.metaText} numberOfLines={1}>
          {viewCount > 0 && ` ${viewCount.toLocaleString()} مشاهدة`}
        </Text> */}
        <View style={styles.metaRow}>
          <Text style={styles.creatorName}>{video.channelName}</Text>

          {!!viewCount && (
            <Text style={styles.metaText}>
              {viewCount.toLocaleString()} مشاهدة
            </Text>
          )}
        </View>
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

      borderRadius: 14,

      borderWidth: 1,
      borderColor: theme.border,

      padding: 10,
    },

    thumbnail: {
      width: 130,
      height: 76,
      borderRadius: 12,

      justifyContent: "center",
      alignItems: "center",

      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,

      marginLeft: 12,

      overflow: "hidden",
    },

    thumbnailImage: {
      resizeMode: "cover",
    },

    playOverlay: {
      width: 46,
      height: 46,

      borderRadius: 23,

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

      color: theme.textPrimary,
      fontFamily: "Alexandria-Bold",
    },

    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 6,
    },

    creatorName: {
      ...TYPOGRAPHY.caption,

      color: theme.primaryLight,

      marginTop: 4,
    },
    metaText: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,

      marginTop: 4,
    },
  });
