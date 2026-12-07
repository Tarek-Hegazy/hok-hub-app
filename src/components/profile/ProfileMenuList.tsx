// src/components/profile/ProfileMenuList.tsx

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { AppNavigationProp } from "../../navigation/types";
import { TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ThemeSwitch from "../settings/ThemeSwitch";

interface Props {
  theme: ThemeColors;
}

export default function ProfileMenuList({ theme }: Props) {
  const navigation = useNavigation<AppNavigationProp>();
  const styles = createStyles(theme);

  return (
    <View style={styles.menuContainer}>
      <ThemeSwitch />
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate("About")}
      >
        <Text style={styles.menuItemText}>من نحن</Text>
        <Ionicons
          name="information-circle-outline"
          size={24}
          color={theme.textSecondary}
        />
      </TouchableOpacity>
      {/* ... أضف باقي عناصر القائمة هنا بنفس الطريقة ... */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate("Contact")}
      >
        <Text style={styles.menuItemText}>تواصل معنا</Text>
        <Ionicons name="mail-outline" size={24} color={theme.textSecondary} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate("Suggestions")}
      >
        <Text style={styles.menuItemText}>الاقتراحات</Text>
        <Ionicons
          name="chatbubble-ellipses-outline"
          size={24}
          color={theme.textSecondary}
        />
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    menuContainer: { paddingHorizontal: 20, paddingTop: 10 },
    menuItem: {
      backgroundColor: theme.surface,
      padding: 15,
      borderRadius: 4,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 10,
      borderWidth: 1,
      borderColor: theme.border,
    },
    menuItemText: { ...TYPOGRAPHY.h3, color: theme.textPrimary },
  });
