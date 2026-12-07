// src/components/profile/EditSection.tsx
import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";

interface EditSectionProps {
  label: string;
  value: string;
  onPress: () => void;
}

export default function EditSection({
  label,
  value,
  onPress,
}: EditSectionProps) {
  const { theme } = useTheme();
  const styles = StyleSheet.create({
    container: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 18,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    label: { ...TYPOGRAPHY.h3, color: theme.textHighlight },
    valueContainer: { flexDirection: "row", alignItems: "center" },
    value: { ...TYPOGRAPHY.body, color: theme.textSecondary, marginRight: 8 },
  });

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueContainer}>
        <Text style={styles.value}>{value}</Text>
        <Ionicons
          name="chevron-back-outline"
          size={20}
          color={theme.textSecondary}
        />
      </View>
    </TouchableOpacity>
  );
}
