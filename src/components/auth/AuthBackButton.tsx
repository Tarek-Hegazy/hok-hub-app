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
      style={styles.button}
    >
      {/* سهم لوحده بلون النص: مفيش دايرة ولا حدود وراه (قرار طارق). */}
      <Ionicons name="chevron-forward" size={26} color={theme.textPrimary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    // نفس قاعدة الهيدر الموحّد: سهم الرجوع على اليمين.
    alignSelf: "flex-end",
    // اللمس لسه ٤٤×٤٤ زي قاعدة التابات، بس من غير أي خلفية مرئية.
    width: 44,
    height: 44,
    margin: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
