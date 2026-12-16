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
import { RADIUS, BORDER } from "../../theme/layout";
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
            <ActivityIndicator color={theme.error} />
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
    container: { paddingHorizontal: 15, paddingBottom: 40, paddingTop: 10 },
    authButton: {
      backgroundColor: theme.primaryFill,
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: "center",
    },
    authButtonText: {
      ...TYPOGRAPHY.h3,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
    signOutButton: {
      minHeight: 44,
      height: 44,
      borderRadius: RADIUS.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.errorWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
    },
    signOutButtonText: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 20, color: theme.error },
  });
