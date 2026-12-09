import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useTheme, ThemeModePreference } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";

const OPTIONS: Array<{ mode: ThemeModePreference; label: string }> = [
  { mode: "dark", label: "داكن" },
  { mode: "light", label: "فاتح" },
  { mode: "system", label: "نظام" },
];

export default function ThemeSwitch() {
  const { preference, setThemeMode, theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>المظهر</Text>
      <View style={styles.options} accessibilityRole="radiogroup">
        {OPTIONS.map(({ mode, label }) => {
          const selected = preference === mode;
          return (
            <TouchableOpacity
              key={mode}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setThemeMode(mode)}
              style={[styles.option, selected && styles.selectedOption]}
            >
              <Text style={[styles.optionText, selected && styles.selectedOptionText]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  container: { gap: 10, paddingVertical: 10 },
  label: { ...TYPOGRAPHY.bigCaption, color: theme.textPrimary, textAlign: "right" },
  options: { flexDirection: "row-reverse", padding: 4, gap: 4, borderRadius: 12, backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.border },
  option: { flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center", paddingHorizontal: 10, borderRadius: 9 },
  selectedOption: { backgroundColor: theme.primary },
  optionText: { ...TYPOGRAPHY.button, color: theme.textSecondary },
  selectedOptionText: { color: theme.background },
});
