// src/components/auth/AuthField.tsx
//
// One labelled field of the auth forms: the 13/700 label, the 48 field, the eye
// on a password, and one line under it that is either a hint or the error. An
// error turns the border to the error colour; the line is the only place the
// message appears.

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardTypeOptions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: (event?: unknown) => void;
  placeholder?: string;
  secure?: boolean;
  error?: string | null;
  hint?: string | null;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  /** The first field sits flush; the rest carry the label's top gap. */
  first?: boolean;
}

export default function AuthField({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  secure = false,
  error,
  hint,
  keyboardType,
  autoCapitalize = "none",
  first = false,
}: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={first ? null : styles.spaced}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.field}>
        <TextInput
          style={[styles.input, secure && styles.inputPadded, !!error && styles.inputError]}
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor={theme.placeholder}
          secureTextEntry={secure && !revealed}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
        />
        {secure && (
          <TouchableOpacity
            style={styles.eye}
            onPress={() => setRevealed((current) => !current)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
          >
            <Ionicons
              name={revealed ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={theme.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!error && !!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    spaced: { marginTop: 14 },
    label: {
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      lineHeight: 20,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    field: { marginTop: 6, position: "relative", justifyContent: "center" },
    input: {
      width: "100%",
      height: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      backgroundColor: theme.inputBackground,
      paddingHorizontal: 14,
      color: theme.textPrimary,
      fontFamily: APP_FONT.medium,
      fontSize: 13,
      lineHeight: 20,
      textAlign: "right",
      writingDirection: "rtl",
    },
    inputPadded: { paddingLeft: 46 },
    inputError: { borderColor: theme.error },
    eye: {
      position: "absolute",
      left: 8,
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    hint: {
      marginTop: 5,
      fontFamily: APP_FONT.medium,
      fontSize: 11,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    error: {
      marginTop: 5,
      fontFamily: APP_FONT.medium,
      fontSize: 11,
      lineHeight: 18,
      color: theme.error,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
