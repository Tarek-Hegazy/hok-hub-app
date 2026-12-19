// src/components/admin/customization/AdminSection.tsx
//
// الكارت الأساسي لأي قسم في شاشة «التعديلات»: عنوان + وصف + المحتوى.
// الأقسام كلها بتتبني عليه، فأي قسم جديد بياخد نفس الشكل والهوية تلقائيًا.

import React, { ReactNode } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../../context/ThemeContext";
import { ThemeColors } from "../../../theme/theme";
import { TYPOGRAPHY } from "../../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../../theme/layout";

interface Props {
  title: string;
  description?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  children: ReactNode;
}

export default function AdminSection({
  title,
  description,
  icon = "options-outline",
  children,
}: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={18} color={theme.primary} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>{title}</Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
        </View>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      gap: SPACING.md,
    },
    header: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: SPACING.sm,
    },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primarySoft,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
    },
    headerText: { flex: 1, gap: 2 },
    title: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
    description: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    body: { gap: SPACING.sm },
  });
