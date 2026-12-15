import React, { useMemo } from "react";
import { View, Text, StyleSheet, Image, ActivityIndicator } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";

export default function SplashScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.container}>
      <Image source={require("../assets/images/MobaLogo.png")} style={styles.logo} />
      <ActivityIndicator color={theme.primary} size="small" style={styles.spinner} />
      <Text style={styles.text}>جاري التحميل...</Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.background },
    logo: { width: 160, height: 160, resizeMode: "contain", borderRadius: 80 },
    spinner: { marginTop: 24 },
    text: { ...TYPOGRAPHY.body, color: theme.textSecondary, marginTop: 12 },
  });
