// src/components/shared/OfflineBanner.tsx

import React, { useEffect, useRef } from "react";
import { Text, StyleSheet, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";

export default function OfflineBanner() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const isConnected = useNetworkStatus();

  // يبدأ خارج الشاشة من الأسفل
  const slideAnim = useRef(new Animated.Value(100)).current;

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: isConnected === false ? 0 : 100, // يطلع فوق لما يفصل، وينزل تحت لما يرجع
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [isConnected, slideAnim]);

  if (isConnected === null) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        { bottom: insets.bottom + 0, transform: [{ translateY: slideAnim }] },
      ]}
    >
      <Ionicons name="cloud-offline-outline" size={20} color={theme.onError} />
      <Text style={styles.text}>أنت غير متصل بالإنترنت</Text>
    </Animated.View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      position: "absolute",
      left: 0,
      right: 0,
      padding: 12,
      backgroundColor: theme.error,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1000,
      elevation: 10,
      borderTopLeftRadius: 12,
      borderTopRightRadius: 12,
    },
    text: {
      ...TYPOGRAPHY.body,
      color: theme.onError,
      fontFamily: APP_FONT.bold,
      marginRight: 10,
    },
  });
