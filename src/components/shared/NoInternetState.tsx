import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";

export default function NoInternetState({ onRetry }: { onRetry?: () => void }) {
  const { theme } = useTheme();
  return (
    <View style={styles.container}>
      <Ionicons name="cloud-offline-outline" size={56} color={theme.textMuted} />
      <Text style={[styles.title, { color: theme.textPrimary }]}>لا يوجد اتصال بالإنترنت</Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>حاول الاتصال مرة أخرى</Text>
      {onRetry ? (
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.primaryFill }]}
          onPress={onRetry}
        >
          <Text style={[styles.buttonText, { color: theme.onPrimaryFill }]}>إعادة المحاولة</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
  title: { ...TYPOGRAPHY.h3, textAlign: "center" },
  subtitle: { ...TYPOGRAPHY.body, textAlign: "center" },
  button: { marginTop: 12, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  buttonText: { ...TYPOGRAPHY.button },
});
