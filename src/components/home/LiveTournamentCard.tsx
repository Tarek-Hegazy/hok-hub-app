import React, { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { LiveTournament } from "../../services/liveTournament";
import { formatTimeUntilStart, getLiveTournamentState } from "../../services/liveTournamentState";

interface Props {
  tournament: LiveTournament;
  onPress: () => void;
}

export default function LiveTournamentCard({ tournament, onPress }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const pulse = useRef(new Animated.Value(1)).current;
  const state = getLiveTournamentState(tournament);

  useEffect(() => {
    if (state !== "live") return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, state]);

  if (!state || state === "ended") return null;

  const upcoming = state === "upcoming";
  const name = tournament.tournament_name ?? "بطولة Honor of Kings";
  const line = upcoming
    ? `${tournament.title ?? ""} ${formatTimeUntilStart(tournament.scheduled_start_at ?? "")}`.trim()
    : (tournament.title ?? "البث شغال دلوقتي");
  const accent = upcoming ? theme.primary : theme.error;

  return (
    <Pressable
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`${upcoming ? "بطولة قريبًا" : "مباشر الآن"}: ${name}`}
    >
      <View style={styles.statusWrap}>
        {upcoming ? (
          <Ionicons name="time-outline" size={19} color={accent} />
        ) : (
          <>
            <Animated.View style={[styles.dotHalo, { opacity: pulse }]} />
            <View style={styles.dot} />
          </>
        )}
      </View>
      <View style={styles.textWrap}>
        <Text style={[styles.statusLabel, { color: accent }]}>
          {upcoming ? "بطولة قريبًا" : "مباشر الآن"}
        </Text>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.line} numberOfLines={1}>
          {line}
        </Text>
      </View>
      <Ionicons name="chevron-back" size={18} color={theme.textMuted} />
    </Pressable>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
      minHeight: MIN_TOUCH_TARGET + 20,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm + 2,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    statusWrap: { width: 19, height: 19, alignItems: "center", justifyContent: "center" },
    dotHalo: {
      position: "absolute",
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: theme.error,
      opacity: 0.35,
    },
    dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: theme.error },
    textWrap: { flex: 1, gap: 1 },
    statusLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      textAlign: "right",
      writingDirection: "rtl",
    },
    name: {
      fontFamily: APP_FONT.bold,
      fontSize: 14,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    line: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
