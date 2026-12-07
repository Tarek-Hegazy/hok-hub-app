// src/components/shared/VideoPlayerModal.tsx

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import YoutubeIframe from "react-native-youtube-iframe";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { supabase } from "../../lib/supabaseClient";
import { ThemeColors } from "../../theme/theme";
import OfflineBanner from "../shared/OfflineBanner"; // ١. استيراد المكون
import { useNetworkStatus } from "../../hooks/useNetworkStatus"; // ٢

interface Props {
  visible: boolean;
  onClose: () => void;
  video: {
    videoId: string;
    title: string;
    channelName: string;
  } | null;
}

const { width } = Dimensions.get("window");
const VIDEO_WIDTH = width;
const VIDEO_HEIGHT = VIDEO_WIDTH * (9 / 16);

export default function VideoPlayerModal({ visible, onClose, video }: Props) {
  const isConnected = useNetworkStatus(); // ٣
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [viewCount, setViewCount] = useState<number | null>(null);

  // 1. ✨ "ذاكرة" لتتبع ما إذا تمت زيادة العداد في هذه الجلسة
  const viewIncremented = useRef(false);

  useEffect(() => {
    // هذا التأثير يعمل عند فتح أو إغلاق المودال
    if (visible && video && isConnected) {
      // عند الفتح، نقوم بجلب عدد المشاهدات الحالي فقط
      const fetchInitialViews = async () => {
        const { data, error } = await supabase
          .from("video_views")
          .select("view_count")
          .eq("video_id", video.videoId)
          .single();

        if (data) {
          setViewCount(data.view_count);
        } else {
          setViewCount(0); // إذا لم يكن هناك سجل، نبدأ من صفر
        }
      };
      fetchInitialViews();
    } else {
      // عند الإغلاق، نقوم بإعادة تعيين كل شيء
      setViewCount(null);
      viewIncremented.current = false;
    }
  }, [visible, video, isConnected]);

  // 2. ✨ دالة يتم استدعاؤها عند تغيير حالة مشغل الفيديو
  const onStateChange = useCallback(
    (state: string) => {
      // نتحقق إذا كانت الحالة "playing" وأننا لم نقم بزيادة العداد من قبل
      if (state === "playing" && !viewIncremented.current && video) {
        console.log("▶️ Video started playing. Incrementing view count...");
        viewIncremented.current = true; // نمنع الزيادة مرة أخرى في هذه الجلسة

        const incrementAndRefresh = async () => {
          // زيادة العداد في قاعدة البيانات (في الخلفية)
          await supabase.rpc("increment_view_count", {
            p_video_id: video.videoId,
          });
          // زيادة العداد في الواجهة فورًا لتجربة مستخدم أفضل
          setViewCount((prev) => (prev !== null ? prev + 1 : 1));
        };
        incrementAndRefresh();
      }
    },
    [video],
  ); // تعتمد فقط على وجود الفيديو

  if (!video) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.title} numberOfLines={1}>
              {video.title}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={32} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>

        {isConnected ? <View style={styles.playerWrapper}>
          <YoutubeIframe
            height={VIDEO_HEIGHT}
            play={true}
            videoId={video.videoId}
            onChangeState={onStateChange} // 3. ✨ ربط الدالة الجديدة هنا
            webViewStyle={{ opacity: 0.99 }}
          />
        </View> : <View style={styles.playerWrapper}><Text style={[styles.title, { padding: 20 }]}>Connect to the internet to play this video.</Text></View>}

        <View style={styles.channelInfoCard}>
          <View style={styles.channelRow}>
            <View style={styles.channelInfoContainer}>
              <Ionicons
                name="logo-youtube"
                size={20}
                color="#FF0000"
                style={styles.channelIcon}
              />

              <Text style={styles.channelText}>{video.channelName}</Text>
            </View>

            <View style={styles.statsContainer}>
              <Ionicons
                name="eye-outline"
                size={16}
                color={theme.textHighlight}
              />

              <Text style={styles.statsText}>
                {viewCount !== null
                  ? ` ${viewCount.toLocaleString()} مشاهدة`
                  : "..."}
              </Text>
            </View>
          </View>
        </View>

        {/* <View style={styles.statsContainer}>
          <Ionicons name="eye-outline" size={20} color={theme.textHighlight} />
          <Text style={styles.statsText}>
            {viewCount !== null
              ? ` ${viewCount.toLocaleString()} مشاهدة`
              : "..."}
          </Text>
        </View> */}
      </SafeAreaView>
      <OfflineBanner />
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },

    header: {
      flexDirection: "row",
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

    closeButton: {
      padding: 4,
    },

    playerWrapper: {
      marginTop: 10,

      width: VIDEO_WIDTH,
      alignSelf: "center",

      backgroundColor: "#000",

      borderWidth: 1,
      borderColor: theme.border,
    },

    channelInfoCard: {
      marginHorizontal: 12,
      marginTop: 12,

      backgroundColor: theme.contentOverlay,

      borderWidth: 1,
      borderColor: theme.border,

      padding: 12,
    },

    channelRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },

    channelInfoContainer: {
      flexDirection: "row-reverse",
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
      flexDirection: "row",
      alignItems: "center",
    },

    statsText: {
      ...TYPOGRAPHY.chip,
      color: theme.textSecondary,
      marginLeft: 4,
    },
  });
