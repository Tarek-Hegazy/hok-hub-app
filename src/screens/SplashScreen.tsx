// src/screens/SplashScreen.tsx

import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";

// 1. استيراد النوع الجديد الذي أنشأناه
import { SplashScreenNavigationProp } from "../navigation/types";

export default function SplashScreen() {
  const navigation = useNavigation<SplashScreenNavigationProp>();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // useEffect(() => {
  //   setTimeout(() => {
  //     navigation.replace("MainApp");
  //   }, 2000);
  // }, []);

  return (
    <View style={styles.container}>
      <Text style={{ ...TYPOGRAPHY.h1, color: theme.textPrimary }}>
        Hok Hub
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.background,
    },
  });
