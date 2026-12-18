// src/screens/LiveTournamentScreen.tsx
//
// «تفاصيل البطولة»: الفيديو شغال فوق، وتحته اسم البطولة والعنوان ووقت البداية.
// الفيديو نفسه مش من عندنا — بنعرض video_id اللي البوت كتبه في live_tournament،
// فلو الصف مش لايف أو مفيش video_id الشاشة بتقول كده بدل ما تعرض فاضي.

import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import CustomHeader from "../components/shared/CustomHeader";
import LoadErrorState from "../components/shared/LoadErrorState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { LiveTournament, fetchLiveTournamentStrict, formatStartedAt } from "../services/liveTournament";

declare const require: (moduleName: string) => { default: React.ComponentType<any> };
const NativeYoutube = Platform.OS === "web" ? null : require("react-native-youtube-iframe").default;

export default function LiveTournamentScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const playerWidth = Math.min(width, 430);
  const playerHeight = Math.round((playerWidth * 9) / 16);

  const [tournament, setTournament] = useState<LiveTournament | null>(null);
  const [loading, setLoading] = useState(true);
  // الفشل كان بيبان كأنه «مفيش بطولة» — المستخدم مش بيفرق بين «مفيش بث» و
  // «الطلب فشل». بقى فيه حالة فشل صريحة مع إعادة محاولة.
  const [failed, setFailed] = useState(false);
  const isConnected = useNetworkStatus();

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const row = await fetchLiveTournamentStrict();
      setTournament(row);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startedAt = formatStartedAt(tournament?.started_at ?? null);
  const videoId = tournament?.video_id ?? null;

  return (
    <View style={styles.container}>
      <CustomHeader title="تفاصيل البطولة" subtitle="بث مباشر" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.playerWrap, { height: playerHeight }]}>
          {videoId && Platform.OS === "web" ? (
            React.createElement("iframe" as React.ElementType, {
              src: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`,
              allow: "autoplay; encrypted-media; fullscreen; picture-in-picture",
              allowFullScreen: true,
              // المستند كله بيتبعت من غير Referer عشان صور الويكي، ويوتيوب بيرفض
              // التشغيل من غير Referer (Error 153). السمة دي على الإطار نفسه
              // بترجّع الـ Referer ليوتيوب وبس، من غير ما تأثر على الصور.
              referrerPolicy: "strict-origin-when-cross-origin",
              style: { width: "100%", height: "100%", border: 0, display: "block" },
            })
          ) : videoId && NativeYoutube ? (
            <NativeYoutube height={playerHeight} width={playerWidth} play videoId={videoId} />
          ) : (
            <View style={styles.playerEmpty}>
              <Ionicons name="videocam-off-outline" size={26} color={theme.textMuted} />
              <Text style={styles.playerEmptyText}>مفيش بث شغال دلوقتي</Text>
            </View>
          )}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : failed ? (
          <LoadErrorState
            message="تعذر تحميل تفاصيل البطولة. جرّب تاني."
            offline={isConnected === false}
            onRetry={() => { setLoading(true); void load(); }}
          />
        ) : tournament ? (
          <View style={styles.infoCard}>
            <View style={styles.liveRow}>
              <View style={styles.dot} />
              <Text style={styles.liveText}>مباشر الآن</Text>
            </View>
            <Text style={styles.name}>{tournament.tournament_name ?? "بطولة مباشرة"}</Text>
            {!!tournament.title && <Text style={styles.title}>{tournament.title}</Text>}
            {!!startedAt && (
              <View style={styles.metaRow}>
                <Ionicons name="time-outline" size={13} color={theme.textSecondary} />
                <Text style={styles.metaText}>بدأت {startedAt}</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.infoCard}>
            <Text style={styles.title}>مفيش بطولة مباشرة دلوقتي.</Text>
            <Text style={styles.metaText}>أول ما بث يبدأ هيظهر هنا وفي الرئيسية.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md },
    playerWrap: {
      width: "100%",
      borderRadius: RADIUS.card,
      overflow: "hidden",
      backgroundColor: "#000",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    playerEmpty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
    playerEmptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    center: { paddingVertical: SPACING.xl, alignItems: "center" },
    infoCard: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      padding: SPACING.lg,
      gap: SPACING.sm,
    },
    liveRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: theme.error },
    liveText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      color: theme.error,
      writingDirection: "rtl",
    },
    name: {
      fontFamily: APP_FONT.bold,
      fontSize: 20,
      lineHeight: 30,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    title: {
      ...TYPOGRAPHY.body,
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    metaRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5 },
    metaText: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
