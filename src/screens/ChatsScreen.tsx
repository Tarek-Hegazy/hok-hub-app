import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { TYPOGRAPHY } from "../theme/typography";

export default function ChatsScreen() {
  const { theme } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[styles.iconWrap, { backgroundColor: theme.surfaceElevated }]}>
          <Ionicons name="chatbubbles-outline" size={30} color={theme.primary} />
        </View>
        <Text style={[TYPOGRAPHY.h2, styles.title, { color: theme.textPrimary }]}>المحادثات</Text>
        <Text style={[TYPOGRAPHY.body, styles.description, { color: theme.textSecondary }]}>ستظهر محادثاتك هنا عند توفرها.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  card: { width: "100%", maxWidth: 360, alignItems: "center", padding: 24, borderRadius: 20, borderWidth: 1 },
  iconWrap: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { textAlign: "center" },
  description: { textAlign: "center", marginTop: 8 },
});
