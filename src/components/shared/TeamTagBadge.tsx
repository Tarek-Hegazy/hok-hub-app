// تاج الفرقة: شارة صغيرة بجانب اسم اللاعب أو اسم الفريق.
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";

interface Props {
  tag?: string | null;
  compact?: boolean;
}

export default function TeamTagBadge({ tag, compact = false }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme, compact), [theme, compact]);
  const clean = String(tag ?? "").trim();
  if (!clean) return null;
  return (
    <View style={styles.badge} accessibilityLabel={`تاج الفرقة ${clean}`}>
      <Text style={styles.text} numberOfLines={1}>
        {clean}
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors, compact: boolean) =>
  StyleSheet.create({
    badge: {
      borderWidth: 1,
      borderColor: "rgba(204,156,83,0.75)",
      backgroundColor: "rgba(204,156,83,0.16)",
      borderRadius: compact ? 5 : 6,
      paddingHorizontal: compact ? 4 : 6,
      paddingVertical: compact ? 0 : 1,
      alignSelf: "flex-start",
    },
    text: {
      fontFamily: APP_FONT.semibold,
      fontSize: compact ? 9 : 10,
      lineHeight: compact ? 12 : 14,
      letterSpacing: 0.6,
      color: theme.primary,
      writingDirection: "ltr",
    },
  });
