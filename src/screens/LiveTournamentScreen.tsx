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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../theme/layout";
import CustomHeader from "../components/shared/CustomHeader";
import LoadErrorState from "../components/shared/LoadErrorState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import {
  LiveTournament,
  fetchLiveTournamentStrict,
  formatEventTime,
} from "../services/liveTournament";
import {
  formatTimeUntilStart,
  getLiveTournamentState,
  LiveTournamentState,
} from "../services/liveTournamentState";

declare const require: (moduleName: string) => {
  default: React.ComponentType<{ [key: string]: unknown }>;
};
const NativeYoutube = Platform.OS === "web" ? null : require("react-native-youtube-iframe").default;

export default function LiveTournamentScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const playerWidth = Math.min(width, 430);
  const playerHeight = Math.round((playerWidth * 9) / 16);

  const [tournament, setTournament] = useState<LiveTournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now());
  const isConnected = useNetworkStatus();

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setTournament(await fetchLiveTournamentStrict());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const state = tournament ? getLiveTournamentState(tournament, now) : null;
  const videoId = state === "live" ? (tournament?.video_id ?? null) : null;
  const startAt = formatEventTime(tournament?.scheduled_start_at ?? null);
  const endAt = formatEventTime(tournament?.ended_at ?? null);

  const statusLabel = (value: LiveTournamentState | null) => {
    if (value === "upcoming") return "بطولة قريبًا";
    if (value === "live") return "مباشر الآن";
    if (value === "ended") return "انتهى";
    return "حالة البث غير متاحة";
  };

  const statusColor =
    state === "live" ? theme.error : state === "upcoming" ? theme.primary : theme.textMuted;

  return (
    <View style={styles.container}>
      <CustomHeader title="تفاصيل البطولة" subtitle="حالة البث" canGoBack />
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
              referrerPolicy: "strict-origin-when-cross-origin",
              style: { width: "100%", height: "100%", border: 0, display: "block" },
            })
          ) : videoId && NativeYoutube ? (
            <NativeYoutube height={playerHeight} width={playerWidth} play videoId={videoId} />
          ) : (
            <View style={styles.playerEmpty}>
              <Ionicons name="videocam-off-outline" size={26} color={theme.textMuted} />
              <Text style={styles.playerEmptyText}>
                {state === "upcoming"
                  ? `الفيديو هيبدأ ${formatTimeUntilStart(tournament?.scheduled_start_at ?? "", now)}`
                  : state === "ended"
                    ? "انتهى البث"
                    : "مفيش بث شغال دلوقتي"}
              </Text>
            </View>
          )}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : failed ? (
          <LoadErrorState
            message="تعذر تحميل تفاصيل البطولة. حاول مرة أخرى."
            offline={isConnected === false}
            onRetry={() => {
              setLoading(true);
              void load();
            }}
          />
        ) : tournament ? (
          <View style={styles.infoCard}>
            <View style={styles.statusRow}>
              {state === "live" ? (
                <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              ) : null}
              <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel(state)}</Text>
            </View>
            <Text style={styles.name}>{tournament.tournament_name ?? "بطولة Honor of Kings"}</Text>
            {!!tournament.title && <Text style={styles.title}>{tournament.title}</Text>}
            {state === "upcoming" ? (
              <Text style={styles.metaText}>
                {`هيبدأ بعد ${formatTimeUntilStart(tournament.scheduled_start_at ?? "", now)}`}
              </Text>
            ) : null}
            {startAt ? (
              <View style={styles.metaRow}>
                <Ionicons name="time-outline" size={13} color={theme.textSecondary} />
                <Text style={styles.metaText}>
                  {state === "upcoming" ? `موعد البداية ${startAt}` : `بدأ ${startAt}`}
                </Text>
              </View>
            ) : null}
            {state === "ended" && endAt ? (
              <View style={styles.metaRow}>
                <Ionicons name="time-outline" size={13} color={theme.textSecondary} />
                <Text style={styles.metaText}>{`انتهى ${endAt}`}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.infoCard}>
            <Text style={styles.title}>مفيش بطولة مباشرة دلوقتي.</Text>
            <Text style={styles.metaText}>أول ما نعرف موعد بث جديد هيظهر هنا وفي الرئيسية.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md, paddingTop: SCREEN_TOP_GAP },
    playerWrap: {
      width: "100%",
      borderRadius: RADIUS.card,
      overflow: "hidden",
      backgroundColor: theme.mediaBackdrop,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    playerEmpty: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      padding: SPACING.md,
    },
    playerEmptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "center",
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
    statusRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    statusDot: { width: 9, height: 9, borderRadius: 5 },
    statusText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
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
