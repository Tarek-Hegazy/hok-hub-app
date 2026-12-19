// src/components/home/LiveTournamentCard.tsx
//
// الكارت اللي بيقعد تحت الكاروسيل في الرئيسية وبيظهر بس لما البطولة تكون لايف.
// نقطة حمرا بتنبض + اسم البطولة + سطر قصير، والضغط بيفتح شاشة «تفاصيل البطولة».

import React, { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { LiveTournament } from "../../services/liveTournament";

interface Props {
  tournament: LiveTournament;
  onPress: () => void;
}

export default function LiveTournamentCard({ tournament, onPress }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const name = tournament.tournament_name ?? "بطولة مباشرة";
  const line = tournament.title ?? "البث شغال دلوقتي";

  return (
    <Pressable
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`البطولة المباشرة: ${name}`}
    >
      <View style={styles.dotWrap}>
        <Animated.View style={[styles.dotHalo, { opacity: pulse }]} />
        <View style={styles.dot} />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.liveLabel}>مباشر الآن</Text>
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
    dotWrap: { width: 18, height: 18, alignItems: "center", justifyContent: "center" },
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
    liveLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      color: theme.error,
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
