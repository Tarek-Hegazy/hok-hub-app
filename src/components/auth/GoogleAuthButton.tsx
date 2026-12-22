// src/components/auth/GoogleAuthButton.tsx
//
// زرار «المتابعة باستخدام جوجل» — نسخة واحدة بتتركّب في شاشة الدخول وشاشة
// إنشاء الحساب، عشان المسار يبقى واحد: سوبابيز بيعمل الحساب لو مش موجود
// وبيسجّل الدخول لو موجود، والبوابة بعدها بتقرر أونبوردنج ولا الرئيسية.

import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { signInWithGoogle } from "../../services/authService";

interface Props {
  label?: string;
}

export default function GoogleAuthButton({ label = "أو المتابعة باستخدام جوجل" }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [busy, setBusy] = useState(false);

  const handlePress = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  return (
    <TouchableOpacity
      style={styles.button}
      onPress={() => void handlePress()}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {busy ? (
        <ActivityIndicator size="small" color={theme.textMuted} />
      ) : (
        <Ionicons name="logo-google" size={16} color={theme.textMuted} />
      )}
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    button: {
      marginTop: 16,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 6,
    },
    text: {
      fontFamily: APP_FONT.medium,
      fontSize: 12,
      lineHeight: 20,
      color: theme.textMuted,
    },
  });
