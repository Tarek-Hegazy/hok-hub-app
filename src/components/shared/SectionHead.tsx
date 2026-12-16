// src/components/shared/SectionHead.tsx
//
// The section head the approved mockups use across the detail screens: a short
// gold rule on the leading edge and the title beside it. The rule is the only
// ornament, so the head stays quiet between cards.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, I18nManager } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  title: string;
  /** Tighter top margin for a head that follows another block directly. */
  compact?: boolean;
}

export default function SectionHead({ title, compact }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={styles.rule} />
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      flexDirection: I18nManager.isRTL ? "row" : "row-reverse",
      alignItems: "center",
      gap: 8,
      marginTop: 15,
      marginBottom: 8,
      paddingHorizontal: 14,
    },
    wrapCompact: { marginTop: 10 },
    rule: {
      width: 3,
      height: 26,
      borderRadius: 2,
      backgroundColor: theme.primary,
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 15.5,
      lineHeight: 24,
      color: theme.textPrimary,
    },
  });
