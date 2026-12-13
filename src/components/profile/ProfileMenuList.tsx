import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { AppNavigationProp } from "../../navigation/types";
import { TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ThemeSwitch from "../settings/ThemeSwitch";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";

interface Props {
  theme: ThemeColors;
}

const LINKS = [
  { route: "About", label: "عن التطبيق", icon: "information-circle-outline" },
  { route: "Contact", label: "تواصل معنا", icon: "mail-outline" },
  { route: "Suggestions", label: "الاقتراحات", icon: "chatbubble-ellipses-outline" },
  { route: "PrivacyPolicy", label: "سياسة الخصوصية", icon: "shield-checkmark-outline" },
  { route: "TermsOfService", label: "الشروط والأحكام", icon: "document-text-outline" },
] as const;

export default function ProfileMenuList({ theme }: Props) {
  const navigation = useNavigation<AppNavigationProp>();
  const isAdmin = useSelector(
    (state: RootState) => state.profile.profile?.account_type === "ADMIN"
  );
  const styles = createStyles(theme);

  return (
    <View style={styles.menuContainer}>
      <ThemeSwitch />
      {isAdmin && (
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate("AdminDashboard")}
          accessibilityRole="button"
        >
          <Text style={styles.menuItemText}>لوحة الأدمن</Text>
          <Ionicons name="stats-chart-outline" size={21} color={theme.primary} />
        </TouchableOpacity>
      )}
      {LINKS.map(({ route, label, icon }) => (
        <TouchableOpacity
          key={route}
          style={styles.menuItem}
          onPress={() => navigation.navigate(route)}
          accessibilityRole="button"
        >
          <Text style={styles.menuItemText}>{label}</Text>
          <Ionicons name={icon} size={21} color={theme.textSecondary} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    menuContainer: { paddingHorizontal: 16, paddingTop: 6, gap: 0 },
    menuItem: {
      backgroundColor: theme.surface,
      minHeight: 48,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 6,
      borderWidth: 1,
      borderColor: theme.border,
    },
    menuItemText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
