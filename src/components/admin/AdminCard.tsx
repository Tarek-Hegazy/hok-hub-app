import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";

interface Props {
  title: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Unread items behind this card: a red dot with the count shows on the card. */
  badge?: number;
  wide?: boolean;
  onPress: () => void;
}

export default function AdminCard({ title, subtitle, icon, badge = 0, wide, onPress }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  return (
    <TouchableOpacity
      style={[styles.card, wide && styles.cardWide]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.top}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={22} color={theme.primary} />
        </View>
        <Ionicons name="chevron-back" size={18} color={theme.textMuted} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
      {badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexGrow: 1,
      flexBasis: "47%",
      minHeight: 112,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      gap: 6,
      justifyContent: "space-between",
      overflow: "hidden",
    },
    cardWide: { flexBasis: "100%", minHeight: 96 },
    top: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primarySoft,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
    },
    title: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
    subtitle: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    badge: {
      position: "absolute",
      top: SPACING.sm,
      left: SPACING.sm,
      minWidth: 22,
      height: 22,
      paddingHorizontal: 5,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.error,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeText: { ...TYPOGRAPHY.caption, color: theme.onError },
  });
