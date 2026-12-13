import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, ThemeModePreference } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { MIN_TOUCH_TARGET } from "../../theme/layout";

const OPTIONS: Array<{
  mode: ThemeModePreference;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}> = [
  { mode: "light", label: "الوضع الفاتح", icon: "sunny-outline" },
  { mode: "dark", label: "الوضع الداكن", icon: "moon-outline" },
  { mode: "system", label: "وضع النظام", icon: "phone-portrait-outline" },
];

export default function ThemeSwitch() {
  const { preference, setThemeMode, theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.labelContainer}>
        <Ionicons name="color-palette-outline" size={18} color={theme.textSecondary} />
        <Text style={styles.label}>المظهر</Text>
      </View>
      <View style={styles.options}>
        {OPTIONS.map(({ mode, label, icon }) => {
          const selected = preference === mode;
          return (
            <TouchableOpacity
              key={mode}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => setThemeMode(mode)}
              style={[styles.option, selected && styles.selectedOption]}
            >
              <Ionicons name={icon} size={17} color={selected ? theme.background : theme.textMuted} />
              <Text numberOfLines={1} style={[styles.optionLabel, { color: selected ? theme.background : theme.textSecondary }]}>
                {label === "الوضع الفاتح" ? "فاتح" : label === "الوضع الداكن" ? "داكن" : "النظام"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      minHeight: 56,
      marginTop: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    labelContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 7,
    },
    label: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    options: {
      flexDirection: "row",
      alignItems: "center",
      padding: 3,
      gap: 3,
      borderRadius: 11,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
    },
    option: {
      minWidth: MIN_TOUCH_TARGET,
      height: 54,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
      gap: 2,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "transparent",
    },
    selectedOption: {
      backgroundColor: theme.primary,
      borderColor: theme.primaryDark,
    },
    optionLabel: { fontSize: 9, lineHeight: 12, fontWeight: "600" },
  });
