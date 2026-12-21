import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { AppNavigationProp } from "../../navigation/types";
import { APP_FONT } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ThemeSwitch from "../settings/ThemeSwitch";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import useUiStrings from "../../hooks/useUiStrings";
import usePermissionMap from "../../hooks/usePermissionMap";
import { ADMIN_CARD_KEYS, adminPanelLabel, hasAnyAdminCard } from "../../lib/adminPanel";

interface Props {
  theme: ThemeColors;
}

const LINKS = [
  {
    route: "About",
    labelKey: "profile.about",
    label: "عن التطبيق",
    icon: "information-circle-outline",
  },
  { route: "Contact", labelKey: "profile.contact", label: "تواصل معنا", icon: "mail-outline" },
  {
    route: "PrivacyPolicy",
    labelKey: "profile.privacy",
    label: "سياسة الخصوصية",
    icon: "shield-checkmark-outline",
  },
  {
    route: "TermsOfService",
    labelKey: "profile.terms",
    label: "الشروط والأحكام",
    icon: "document-text-outline",
  },
] as const;

const PROFILE_STRINGS: Record<string, string> = {
  "profile.about": "عن التطبيق",
  "profile.contact": "تواصل معنا",
  "profile.privacy": "سياسة الخصوصية",
  "profile.terms": "الشروط والأحكام",
};

export default function ProfileMenuList({ theme }: Props) {
  const navigation = useNavigation<AppNavigationProp>();
  const accountType = useSelector(
    (state: RootState) => state.profile.profile?.account_type ?? null,
  );
  // اللوحة بتظهر بس لو فيه صلاحية واحدة على الأقل بتفتح كارت. صفر = مخفية.
  const permissionMap = usePermissionMap([...ADMIN_CARD_KEYS]);
  // الأدمن بيشوف اللوحة دايمًا: البادج بيقول «إدارة» فالمستخدم مستني الزرار
  // يظهر معاه. غير الأدمن لسه محكوم بالصلاحيات.
  const isAdminAccount = String(accountType ?? "").trim().toUpperCase() === "ADMIN";
  const showAdminPanel = isAdminAccount || hasAnyAdminCard(permissionMap);
  const strings = useUiStrings(PROFILE_STRINGS);
  const styles = createStyles(theme);

  return (
    <View style={styles.menuContainer}>
      <ThemeSwitch />
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate("NotificationsSettings")}
        accessibilityRole="button"
        accessibilityLabel="الإشعارات"
      >
        <Ionicons name="notifications-outline" size={19} color={theme.primary} />
        <Text style={styles.menuItemText}>الإشعارات</Text>
      </TouchableOpacity>
      {showAdminPanel && (
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate("AdminDashboard")}
          accessibilityRole="button"
          accessibilityLabel={adminPanelLabel(accountType)}
        >
          <Ionicons name="stats-chart-outline" size={19} color={theme.primary} />
          <Text style={styles.menuItemText}>{adminPanelLabel(accountType)}</Text>
        </TouchableOpacity>
      )}
      {/* تغيير كلمة المرور: مكانه هنا في قائمة الحساب زي ما طارق متوقع. */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate("ChangePassword")}
        accessibilityRole="button"
        accessibilityLabel="تغيير كلمة المرور"
      >
        <Ionicons name="lock-closed-outline" size={19} color={theme.primary} />
        <Text style={styles.menuItemText}>تغيير كلمة المرور</Text>
      </TouchableOpacity>
      {LINKS.map(({ route, label, labelKey, icon }) => (
        <TouchableOpacity
          key={route}
          style={styles.menuItem}
          onPress={() => navigation.navigate(route)}
          accessibilityRole="button"
        >
          <Ionicons name={icon} size={19} color={theme.primary} />
          <Text style={styles.menuItemText}>{strings[labelKey] ?? label}</Text>
        </TouchableOpacity>
      ))}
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
      // RTL: الأيقونة على اليمين والنص جنبها، مش على الطرفين.
      justifyContent: "flex-start",
      gap: 8,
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
