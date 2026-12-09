import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { RADIUS, SPACING } from "../../theme/layout";
import { Ionicons } from "@expo/vector-icons";
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface Props {
  activeSkill: Equipment["active_skill"];
}

export default function EquipmentActiveSkill({ activeSkill }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!activeSkill) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.mainTitle}>⚡ المهارة النشطة</Text>

      <View style={styles.skillCard}>
        <Text style={styles.skillName}>{decodeUnicodeEscapes(activeSkill.name?.ar)}</Text>

        <Text style={styles.skillDescription}>
          {decodeUnicodeEscapes(activeSkill.description?.ar)}
        </Text>

        {!!activeSkill.cooldown && (
          <View style={styles.cooldownBadge}>
            <Ionicons name="time-outline" size={14} color={theme.primary} />
            <Text style={styles.cooldownText}>
              {decodeUnicodeEscapes(activeSkill.cooldown)} ثانية
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginHorizontal: SPACING.md,
      marginVertical: SPACING.sm,

      backgroundColor: theme.surface,

      borderRadius: RADIUS.lg,

      borderWidth: 1,
      borderColor: theme.border,

      padding: SPACING.md,
    },

    mainTitle: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textHighlight,

      marginBottom: 10,
    },

    skillCard: {
      padding: SPACING.md,

      borderRadius: RADIUS.md,

      backgroundColor: theme.badgeBackground,

      borderWidth: 1,
      borderColor: theme.border,
    },

    skillName: {
      ...TYPOGRAPHY.caption,

      color: theme.accent,

      marginBottom: SPACING.xs,
    },

    skillDescription: {
      ...TYPOGRAPHY.badge,

      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },

    cooldownBadge: {
      alignSelf: "flex-start",
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: SPACING.sm,
      marginTop: SPACING.sm,

      paddingHorizontal: SPACING.sm,
      paddingVertical: 4,

      borderRadius: 999,

      backgroundColor: theme.contentOverlay,
    },

    cooldownText: {
      ...TYPOGRAPHY.chip,

      color: theme.textHighlight,
    },
  });
