import React from "react";
import { ActivityIndicator, View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { AppNavigationProp } from "../../navigation/types";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ThemeSwitch from "../settings/ThemeSwitch";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";

interface Props {
  theme: ThemeColors;
  /** تسجيل الخروج من جوه قايمة الإعدادات (كان زرار عائم تحت). */
  onSignOut?: () => void;
  signingOut?: boolean;
}

const LINKS = [
  { route: "About", label: "عن التطبيق", icon: "information-circle-outline" },
  { route: "Contact", label: "تواصل معنا", icon: "mail-outline" },
  { route: "PrivacyPolicy", label: "سياسة الخصوصية", icon: "shield-checkmark-outline" },
  { route: "TermsOfService", label: "الشروط والأحكام", icon: "document-text-outline" },
] as const;

export default function ProfileMenuList({ theme, onSignOut, signingOut }: Props) {
  const navigation = useNavigation<AppNavigationProp>();
  const isAdmin = useSelector(
    (state: RootState) => state.profile.profile?.account_type === "ADMIN"
  );
  const isLoggedIn = useSelector((state: RootState) => !!state.auth.session);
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
          <Ionicons name="stats-chart-outline" size={19} color={theme.primary} />
        </TouchableOpacity>
      )}
      {isLoggedIn && (
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate("ChangePassword")}
          accessibilityRole="button"
        >
          <Text style={styles.menuItemText}>تغيير كلمة المرور</Text>
          <Ionicons name="lock-closed-outline" size={19} color={theme.primary} />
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
          <Ionicons name={icon} size={19} color={theme.primary} />
        </TouchableOpacity>
      ))}
      {isLoggedIn && onSignOut ? (
        <TouchableOpacity
          style={styles.menuItem}
          onPress={onSignOut}
          disabled={signingOut}
          accessibilityRole="button"
        >
          {signingOut ? (
            <ActivityIndicator color={theme.error} />
          ) : (
            <Text style={[styles.menuItemText, { color: theme.error }]}>تسجيل الخروج</Text>
          )}
          <Ionicons name="log-out-outline" size={19} color={theme.error} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    menuContainer: { paddingHorizontal: 15, paddingTop: 0, gap: 6 },
    menuItem: {
      backgroundColor: theme.surface,
      minHeight: 42,
      height: 42,
      paddingHorizontal: 12,
      borderRadius: 12,
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.goldHairline,
    },
    menuItemText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      lineHeight: 20,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
