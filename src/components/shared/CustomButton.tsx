// src/components/shared/CustomButton.tsx

import React from "react";
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { RADIUS } from "../../theme/layout";

interface CustomButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export default function CustomButton({
  title,
  onPress,
  loading = false,
  disabled = false,
}: CustomButtonProps) {
  const { theme } = useTheme();

  const styles = StyleSheet.create({
    button: {
      backgroundColor: theme.primaryFill,
      padding: 15,
      borderRadius: RADIUS.sm,
      alignItems: "center",
      opacity: disabled || loading ? 0.6 : 1,
    },
    text: {
      ...TYPOGRAPHY.h4,
      color: theme.onPrimaryFill, // لون نص عكس الخلفية
      // fontWeight: "bold",
    },
  });

  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator color={theme.onPrimaryFill} />
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}
