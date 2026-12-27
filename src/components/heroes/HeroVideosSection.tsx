import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { GuideVideo } from "../../store/slices/heroesSlice";

import CollapsibleSection from "../shared/CollapsibleSection";
import VideoCard from "./VideoCard";

import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { localizedText } from "./heroData";

interface Props {
  videos: GuideVideo[] | null;
  onPlayVideo: (videoId: string) => void;
}

export default function HeroVideosSection({ videos, onPlayVideo }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <CollapsibleSection title="فيديوهات الشرح">
      {videos && videos.length > 0 ? (
        <>
          <Text style={styles.helperText}>أفضل الشروحات والدروس لمساعدتك على إتقان البطل</Text>

          <View style={styles.videosContainer}>
            {videos.map((video, index) => (
              <VideoCard
                key={
                  video.youtubeId ||
                  `${localizedText(video.title) || localizedText(video.channelName) || "video"}-${index}`
                }
                video={video}
                onPress={onPlayVideo}
              />
            ))}
          </View>
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>لا توجد فيديوهات حالياً</Text>

          <Text style={styles.emptySubtitle}>سيتم إضافة شروحات ودروس لهذا البطل قريباً</Text>
        </View>
      )}
    </CollapsibleSection>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    helperText: {
      ...TYPOGRAPHY.chip,
      color: theme.textMuted,
      // سطر الوصف تحت عنوان القسم بيبدأ من اليمين زي باقي القسم (٢٧ ديسمبر).
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 12,
    },

    videosContainer: {
      gap: 10,
    },

    emptyContainer: {
      alignItems: "center",

      paddingVertical: 20,
    },

    emptyTitle: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textPrimary,

      marginBottom: 4,
    },

    emptySubtitle: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,

      textAlign: "center",
    },
  });
}
