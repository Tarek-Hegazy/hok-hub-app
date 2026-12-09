// src/components/shared/OfflinePlaceholder.tsx

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ScreenContainer from "./ScreenContainer"; // سنستخدمه كخلفية

const logo = require("../../../assets/images/MobaLogo.png");

interface Props {
  onRetry: () => void;
}

export default function OfflinePlaceholder({ onRetry }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();

  return (
    <ScreenContainer withImage>
      <View style={styles.container}>
        <Image source={logo} style={styles.logo} />
        <Text style={styles.title}>لا يوجد اتصال بالإنترنت</Text>
        <Text style={styles.subtitle}>
          يرجى التحقق من اتصالك بالشبكة والمحاولة مرة أخرى.
        </Text>

        <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
          <Ionicons name="refresh" size={20} color={theme.navbar} />
          <Text style={styles.buttonText}>إعادة المحاولة</Text>
        </TouchableOpacity>

        {navigation.canGoBack() && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>رجوع</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 30,
    },
    logo: {
      width: 100,
      height: 100,
      marginBottom: 30,
      opacity: 0.7,
    },
    title: {
      ...TYPOGRAPHY.h1,
      color: theme.textPrimary,
      textAlign: "center",
      marginBottom: 10,
    },
    subtitle: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
      marginBottom: 40,
    },
    retryButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.primary,
      paddingVertical: 12,
      paddingHorizontal: 40,
      borderRadius: 8,
      elevation: 3,
    },
    buttonText: {
      ...TYPOGRAPHY.h3,
      color: theme.navbar,
      fontFamily: APP_FONT.bold,
      marginRight: 10,
    },
    backButton: {
      marginTop: 20,
    },
    backButtonText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textDecorationLine: "underline",
    },
  });
