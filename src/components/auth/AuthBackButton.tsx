import React from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { AppNavigationProp } from "../../navigation/types";
import { useTheme } from "../../context/ThemeContext";

export default function AuthBackButton() {
  const navigation = useNavigation<AppNavigationProp>();
  const { theme } = useTheme();
  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else if (navigation.getState()?.routeNames?.includes("GuestApp"))
      navigation.navigate("GuestApp");
    else navigation.navigate("MainApp");
  };

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="العودة إلى التطبيق"
      onPress={goBack}
      style={[styles.button, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Ionicons name="chevron-forward" size={24} color={theme.primary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    // نفس قاعدة الهيدر الموحّد: سهم الرجوع على اليمين.
    alignSelf: "flex-end",
    width: 44,
    height: 44,
    margin: 12,
    borderWidth: 1,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
