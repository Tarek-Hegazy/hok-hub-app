// src/screens/HeroesScreen.tsx

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { TYPOGRAPHY } from "../theme/typography";

export default function SuggestionsScreen() {
  const { theme } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Text style={[TYPOGRAPHY.h1, { color: theme.textPrimary }]}>
        ط§ظ„ط¥ظ‚طھط±ط§ط­ط§طھ
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
