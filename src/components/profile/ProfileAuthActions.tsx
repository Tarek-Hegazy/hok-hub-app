// src/components/profile/ProfileAuthActions.tsx

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../../navigation/types";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";

interface Props {
  isLoggedIn: boolean;
  onSignOut: () => void;
  loading: boolean;
  theme: ThemeColors;
}

export default function ProfileAuthActions({
  isLoggedIn,
  onSignOut,
  loading,
  theme,
}: Props) {
  const navigation = useNavigation<AppNavigationProp>();
  const styles = createStyles(theme);

  if (isLoggedIn) {
    return (
      <View style={styles.container}>
        <TouchableOpacity
          style={styles.signOutButton}
          onPress={onSignOut}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={theme.textPrimary} />
          ) : (
            <Text style={styles.signOutButtonText}>تسجيل الخروج</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.authButton}
        onPress={() => navigation.navigate("Auth")}
      >
        <Text style={styles.authButtonText}>تسجيل الدخول / إنشاء حساب</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { paddingHorizontal: 20, paddingBottom: 40, paddingTop: 20 },
    authButton: {
      backgroundColor: theme.primary,
      padding: 15,
      borderRadius: 4,
      alignItems: "center",
    },
    authButtonText: {
      ...TYPOGRAPHY.h3,
      color: theme.navbar,
      fontFamily: APP_FONT.bold,
    },
    signOutButton: {
      backgroundColor: theme.error,
      padding: 12,
      borderRadius: 4,
      alignItems: "center",
    },
    signOutButtonText: { ...TYPOGRAPHY.h3, color: theme.textPrimary },
  });
