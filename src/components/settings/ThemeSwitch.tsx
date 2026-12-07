import React from "react";
import { View, Text, Switch, StyleSheet } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";

export default function ThemeSwitch() {
  const { mode, toggleTheme, theme } = useTheme();
  const isDarkMode = mode === "dark";

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.textPrimary }]}>
        {isDarkMode ? "الوضع الغامق" : "الوضع الفاتح"}
      </Text>
      <Switch
        trackColor={{ false: "#767577", true: theme.primary }}
        thumbColor={isDarkMode ? theme.accent : "#f4f3f4"}
        onValueChange={toggleTheme}
        value={isDarkMode}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  label: {
    ...TYPOGRAPHY.body,
    marginRight: 10,
  },
});
