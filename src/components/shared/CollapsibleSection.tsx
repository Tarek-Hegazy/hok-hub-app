import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  LayoutAnimation,
  UIManager,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface Props {
  title: string;
  children: React.ReactNode;
}

export default function CollapsibleSection({ title, children }: Props) {
  const { theme, mode } = useTheme();

  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  const [isCollapsed, setIsCollapsed] = useState(true);

  const toggleCollapse = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    setIsCollapsed(!isCollapsed);
  };

  return (
    <View style={[styles.container, !isCollapsed && styles.containerExpanded]}>
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.header}
        onPress={toggleCollapse}
      >
        <View style={styles.titleContainer}>
          <View style={styles.titleAccent} />

          <Text style={styles.title}>{title}</Text>
        </View>

        <View
          style={[
            styles.iconContainer,
            !isCollapsed && styles.iconContainerExpanded,
          ]}
        >
          <Ionicons
            name={isCollapsed ? "chevron-down-outline" : "chevron-up-outline"}
            size={18}
            color={theme.textHighlight}
          />
        </View>
      </TouchableOpacity>

      {!isCollapsed && <View style={styles.content}>{children}</View>}
    </View>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      marginBottom: 14,

      backgroundColor: theme.surface,

      borderRadius: 16,

      borderWidth: 1,
      borderColor: theme.border,

      overflow: "hidden",
    },

    containerExpanded: {
      borderColor: theme.primary,
    },

    header: {
      minHeight: 58,

      paddingHorizontal: 16,
      paddingVertical: 14,

      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    titleContainer: {
      flexDirection: "row",
      alignItems: "center",

      gap: 10,
    },

    titleAccent: {
      width: 3,
      height: 18,

      borderRadius: 99,

      backgroundColor: theme.primary,
    },

    title: {
      ...TYPOGRAPHY.h4,

      color: theme.textPrimary,

      writingDirection: "rtl",
    },

    iconContainer: {
      width: 30,
      height: 30,

      borderRadius: 999,

      backgroundColor: theme.surfaceElevated,

      justifyContent: "center",
      alignItems: "center",
    },

    iconContainerExpanded: {
      backgroundColor: theme.badgeBackground,
    },

    content: {
      paddingHorizontal: 16,
      paddingVertical: 14,

      borderTopWidth: 1,
      borderTopColor: theme.separator,
    },
  });
