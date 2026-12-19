// src/components/shared/VideoPlayerModal.tsx

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  Linking,
} from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import YoutubeIframe from "react-native-youtube-iframe";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { supabase } from "../../lib/supabaseClient";
import { ThemeColors } from "../../theme/theme";
import { decodeUnicodeEscapes } from "./heroData";
import OfflineBanner from "../shared/OfflineBanner"; // ١. استيراد المكون
import { useNetworkStatus } from "../../hooks/useNetworkStatus"; // ٢
import { formatNumber } from "../../lib/format";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  visible: boolean;
  onClose: () => void;
  onPlaybackError?: () => void;
  video: {
    videoId?: string;
    url?: string;
    title: string;
    channelName: string;
    subtitle?: string;
    unavailableMessage?: string;
  } | null;
}

declare const require: (moduleName: string) => {
  WebView: React.ComponentType<{ [key: string]: unknown }>;
};
const NativeWebView = Platform.OS === "web" ? null : require("react-native-webview").WebView;

const { width } = Dimensions.get("window");
const VIDEO_WIDTH = width;
const VIDEO_HEIGHT = VIDEO_WIDTH * (9 / 16);

export default function VideoPlayerModal({ visible, onClose, onPlaybackError, video }: Props) {
  const isConnected = useNetworkStatus(); // ٣
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [viewCount, setViewCount] = useState<number | null>(null);
  const [playbackError, setPlaybackError] = useState(false);
  const reportPlaybackError = useCallback(() => {
    setPlaybackError(true);
    onPlaybackError?.();
  }, [onPlaybackError]);

  // 1. ✨ "ذاكرة" لتتبع ما إذا تمت زيادة العداد في هذه الجلسة
  const viewIncremented = useRef(false);
  const videoId = video?.videoId?.trim();

  useEffect(() => {
    let isCurrentRequest = true;
    // هذا التأثير يعمل عند فتح أو إغلاق المودال
    if (visible && videoId && isConnected) {
      viewIncremented.current = false;
      setViewCount(null);
      // عند الفتح، نقوم بجلب عدد المشاهدات الحالي فقط
      const fetchInitialViews = async () => {
        const { data, error } = await supabase
          .from("video_views")
          .select("view_count")
          .eq("video_id", videoId)
          .maybeSingle();

        if (!isCurrentRequest) return;
        if (error) {
          console.error("Failed to load video view count:", error);
          setViewCount(null);
        } else if (data) {
          setViewCount(data.view_count);
        } else {
          setViewCount(0);
        }
      };
      void fetchInitialViews();
    } else {
      // عند الإغلاق، نقوم بإعادة تعيين كل شيء
      setViewCount(null);
      viewIncremented.current = false;
    }
    setPlaybackError(false);
    return () => {
      isCurrentRequest = false;
    };
  }, [visible, videoId, isConnected]);

  // 2. ✨ دالة يتم استدعاؤها عند تغيير حالة مشغل الفيديو
  const onStateChange = useCallback(
    (state: string) => {
      // نتحقق إذا كانت الحالة "playing" وأننا لم نقم بزيادة العداد من قبل
      if (state === "playing" && !viewIncremented.current && videoId) {
        const incrementAndRefresh = async () => {
          try {
            const { error } = await supabase.rpc("increment_view_count", {
              p_video_id: videoId,
            });
            if (error) throw error;
            viewIncremented.current = true;
            setViewCount((prev) => (prev !== null ? prev + 1 : 1));
          } catch (error) {
            console.error("Failed to increment video view count:", error);
          }
        };
        void incrementAndRefresh();
      }
    },
    [videoId],
  ); // تعتمد فقط على وجود الفيديو

  if (!video) return null;
  const displayText = (value: unknown, fallback = "") => decodeUnicodeEscapes(value, fallback);
  const mediaUrl = video.url || "";
  const isDirectVideo = /\.(?:mp4|m4v|mov|webm|m3u8)(?:[?#]|$)/i.test(mediaUrl);
  const fallbackUrl =
    mediaUrl || (video.videoId ? `https://www.youtube.com/watch?v=${video.videoId}` : "");
  const unavailableMessage = displayText(
    video.unavailableMessage,
    "فيديو البطل غير متاح حالياً من المصدر",
  );

  return (
    <ToastAwareModal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.title} numberOfLines={1}>
              {displayText(video.title, "فيديو")}
            </Text>
            {!!displayText(video.subtitle) && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {displayText(video.subtitle)}
              </Text>
            )}
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
          >
            <Ionicons name="close" size={32} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
        {isConnected ? (
          <View style={styles.playerWrapper}>
            {video.videoId && Platform.OS !== "web" && (
              <YoutubeIframe
                height={VIDEO_HEIGHT}
                play
                videoId={video.videoId}
                onChangeState={onStateChange}
                onError={reportPlaybackError}
                webViewStyle={{ opacity: 0.99 }}
              />
            )}
            {video.videoId &&
              Platform.OS === "web" &&
              React.createElement("iframe" as React.ElementType, {
                src: `https://www.youtube.com/embed/${video.videoId}`,
                allow: "autoplay; fullscreen; picture-in-picture",
                allowFullScreen: true,
                onError: reportPlaybackError,
                style: { width: "100%", height: VIDEO_HEIGHT, border: 0 },
              })}
            {!video.videoId &&
              mediaUrl &&
              Platform.OS === "web" &&
              React.createElement(
                (isDirectVideo ? "video" : "iframe") as React.ElementType,
                isDirectVideo
                  ? {
                      src: mediaUrl,
                      controls: true,
                      autoPlay: true,
                      playsInline: true,
                      onError: reportPlaybackError,
                      style: { width: "100%", height: VIDEO_HEIGHT, backgroundColor: "#000" },
                    }
                  : {
                      src: mediaUrl,
                      allow: "autoplay; fullscreen; picture-in-picture",
                      allowFullScreen: true,
                      onError: reportPlaybackError,
                      style: { width: "100%", height: VIDEO_HEIGHT, border: 0 },
                    },
              )}
            {!video.videoId && mediaUrl && NativeWebView && (
              <NativeWebView
                source={
                  isDirectVideo
                    ? {
                        html: `<html><body style="margin:0;background:#000"><video src="${mediaUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" controls autoplay playsinline onerror="window.ReactNativeWebView.postMessage('video-error')" style="width:100vw;height:100vh"></video></body></html>`,
                      }
                    : { uri: mediaUrl }
                }
                style={styles.nativePlayer}
                allowsFullscreenVideo
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                onError={reportPlaybackError}
                onMessage={(event: { nativeEvent: { data: string } }) => {
                  if (event.nativeEvent.data === "video-error") reportPlaybackError();
                }}
              />
            )}
            {(playbackError || (!video.videoId && !mediaUrl)) && (
              <View style={styles.playbackFallback}>
                <Text style={styles.fallbackText}>
                  {video.unavailableMessage
                    ? unavailableMessage
                    : displayText(
                        "\\u062a\\u0639\\u0630\\u0631 \\u062a\\u0634\\u063a\\u064a\\u0644 \\u0627\\u0644\\u0641\\u064a\\u062f\\u064a\\u0648 \\u062f\\u0627\\u062e\\u0644 \\u0627\\u0644\\u062a\\u0637\\u0628\\u064a\\u0642.",
                      )}
                </Text>
                {!!fallbackUrl && !video.unavailableMessage && (
                  <TouchableOpacity onPress={() => void Linking.openURL(fallbackUrl)}>
                    <Text style={styles.fallbackLink}>
                      {displayText(
                        "\\u0641\\u062a\\u062d \\u0627\\u0644\\u0641\\u064a\\u062f\\u064a\\u0648",
                      )}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.playerWrapper}>
            <Text style={[styles.title, { padding: 20 }]}>
              {video.unavailableMessage
                ? unavailableMessage
                : displayText(
                    "\\u0644\\u0627 \\u064a\\u0648\\u062c\\u062f \\u0627\\u062a\\u0635\\u0627\\u0644 \\u0628\\u0627\\u0644\\u0625\\u0646\\u062a\\u0631\\u0646\\u062a \\u0644\\u062a\\u0634\\u063a\\u064a\\u0644 \\u0627\\u0644\\u0641\\u064a\\u062f\\u064a\\u0648.",
                  )}
            </Text>
          </View>
        )}

        <View style={styles.channelInfoCard}>
          <View style={styles.channelRow}>
            <View style={styles.channelInfoContainer}>
              <Ionicons
                name={video.videoId ? "logo-youtube" : "videocam-outline"}
                size={20}
                color="#FF0000"
                style={styles.channelIcon}
              />

              <Text style={styles.channelText}>{displayText(video.channelName, "فيديو")}</Text>
            </View>

            {video.videoId && (
              <View style={styles.statsContainer}>
                <Ionicons name="eye-outline" size={16} color={theme.textHighlight} />

                <Text style={styles.statsText}>
                  {viewCount !== null
                    ? displayText(
                        ` ${formatNumber(viewCount)} \\u0645\\u0634\\u0627\\u0647\\u062f\\u0629`,
                      )
                    : "..."}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* <View style={styles.statsContainer}>
          <Ionicons name="eye-outline" size={20} color={theme.textHighlight} />
          <Text style={styles.statsText}>
            {viewCount !== null
              ? displayText(` ${formatNumber(viewCount)} \\u0645\\u0634\\u0627\\u0647\\u062f\\u0629`)
              : "..."}
          </Text>
        </View> */}
      </SafeAreaView>
      <OfflineBanner />
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },

    header: {
      flexDirection: "row-reverse",
      alignItems: "center",

      paddingHorizontal: 12,
      paddingVertical: 8,

      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },

    headerTextContainer: {
      flex: 1,
      marginRight: 10,
    },

    title: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textPrimary,
    },

    subtitle: { ...TYPOGRAPHY.caption, color: theme.textSecondary },

    closeButton: {
      padding: 4,
    },

    nativePlayer: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT, backgroundColor: "#000" },
    playbackFallback: {
      position: "absolute",
      left: 12,
      right: 12,
      bottom: 12,
      alignItems: "center",
      gap: 8,
      backgroundColor: "rgba(0,0,0,0.82)",
      padding: 12,
      borderRadius: RADIUS.chip,
    },
    fallbackText: { ...TYPOGRAPHY.caption, color: theme.onImage },
    fallbackLink: { ...TYPOGRAPHY.caption, color: theme.accent, textDecorationLine: "underline" },

    playerWrapper: {
      marginTop: 10,

      width: VIDEO_WIDTH,
      alignSelf: "center",

      backgroundColor: "#000",

      borderWidth: BORDER.hairline,
      borderColor: theme.border,
    },

    channelInfoCard: {
      marginHorizontal: 12,
      marginTop: 12,

      backgroundColor: theme.contentOverlay,

      borderWidth: BORDER.hairline,
      borderColor: theme.border,

      padding: 12,
    },

    channelRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    channelInfoContainer: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },

    channelIcon: {
      marginLeft: 8,
    },

    channelText: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textPrimary,
    },

    statsContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },

    statsText: {
      ...TYPOGRAPHY.chip,
      color: theme.textSecondary,
      marginLeft: 4,
    },
  });
