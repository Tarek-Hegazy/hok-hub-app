// src/components/profile/ProfileStatsCard.tsx

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Profile } from "../../store/slices/profileSlice";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";

interface Props {
  profile: Profile | null;
}

// معادلة بسيطة لحساب الـ XP المطلوب (يمكن تطويرها لاحقًا)
const calculateRequiredXp = (level: number) => {
  return 1000 * Math.pow(1.1, level - 1);
};

export default function ProfileStatsCard({ profile }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  if (!profile) return null;

  const requiredXp = calculateRequiredXp(profile.level);
  const xpPercentage = Math.min(100, (profile.xp / requiredXp) * 100);

  return (
    <View style={styles.card}>
      <View style={styles.statBox}>
        <Text style={styles.statLabel}>المستوى</Text>
        <Text style={styles.statValue}>{profile.level}</Text>
      </View>

      <View style={styles.xpContainer}>
        <View style={styles.xpRow}>
          <Text style={styles.xpText}>
            {profile.xp.toLocaleString()} /
            {Math.floor(requiredXp).toLocaleString()}
          </Text>
          <Text style={styles.statLabel}>XP</Text>
        </View>
        <View style={styles.progressBarBackground}>
          <View
            style={[styles.progressBarFill, { width: `${xpPercentage}%` }]}
          />
        </View>
      </View>

      <View style={styles.statBox}>
        <Text style={styles.statLabel}>النقاط</Text>
        <View style={styles.pointsContainer}>
          <Ionicons name="diamond-outline" size={16} color={theme.accent} />
          <Text style={[styles.statValue, styles.pointsValue]}>
            {profile.points.toLocaleString()}
          </Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.surface,
      marginHorizontal: 15,
      padding: 15,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
      marginTop: 15,
    },
    statBox: {
      alignItems: "center",
    },
    statLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
    },
    statValue: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
    },
    pointsContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    pointsValue: {
      color: theme.accent,
    },
    xpContainer: {
      flex: 1,
      marginHorizontal: 15,
    },
    xpRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    xpText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
    },
    progressBarBackground: {
      height: 6,
      backgroundColor: theme.background,
      borderRadius: 3,
    },
    progressBarFill: {
      height: "100%",
      backgroundColor: theme.primary,
      borderRadius: 3,
    },
  });
