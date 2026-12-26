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
import { RADIUS, BORDER } from "../../theme/layout";
import { useShareExpanded } from "../../share/shareMode";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface Props {
  title: string;
  children: React.ReactNode;
  defaultExpanded?: boolean;
}

export default function CollapsibleSection({ title, children, defaultExpanded = false }: Props) {
  const { theme, mode } = useTheme();

  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  const [isCollapsed, setIsCollapsed] = useState(!defaultExpanded);
  // وقت تجهيز بوستر المشاركة كل الأقسام بتتفتح عشان السكرين شوت تاخد المحتوى كله.
  const shareExpanded = useShareExpanded();
  const collapsed = shareExpanded ? false : isCollapsed;

  const toggleCollapse = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    setIsCollapsed(!isCollapsed);
  };

  return (
    <View style={[styles.container, !collapsed && styles.containerExpanded]}>
      <TouchableOpacity activeOpacity={0.85} style={styles.header} onPress={toggleCollapse}>
        <View style={styles.titleContainer}>
          <View style={styles.titleAccent} />

          <Text style={styles.title}>{title}</Text>
        </View>

        <View style={[styles.iconContainer, !collapsed && styles.iconContainerExpanded]}>
          <Ionicons
            name={collapsed ? "chevron-down-outline" : "chevron-up-outline"}
            size={18}
            color={theme.primary}
          />
        </View>
      </TouchableOpacity>

      {!collapsed && <View style={styles.content}>{children}</View>}
    </View>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      marginBottom: 9,

      backgroundColor: theme.surface,

      borderRadius: RADIUS.xl,

      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,

      overflow: "hidden",
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: mode === "dark" ? 0.11 : 0.07,
      shadowRadius: 10,
      elevation: 2,
    },

    containerExpanded: {
      borderColor: theme.primary,
      elevation: 3,
    },

    header: {
      minHeight: 50,

      paddingHorizontal: 13,
      paddingVertical: 10,

      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.surfaceElevated,
    },

    titleContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",

      gap: 10,
    },

    titleAccent: {
      width: 4,
      height: 22,

      borderRadius: RADIUS.pill,

      backgroundColor: theme.primaryFill,
    },

    title: {
      ...TYPOGRAPHY.h4,

      color: theme.textPrimary,

      writingDirection: "rtl",
    },

    iconContainer: {
      width: 30,
      height: 30,

      borderRadius: RADIUS.pill,

      backgroundColor: theme.surfaceElevated,

      justifyContent: "center",
      alignItems: "center",
    },

    iconContainerExpanded: {
      backgroundColor: theme.badgeBackground,
    },

    content: {
      paddingHorizontal: 11,
      paddingVertical: 11,

      borderTopWidth: 1,
      borderTopColor: theme.separator,
      backgroundColor: mode === "light" ? theme.surface : theme.backgroundSecondary,
    },
  });
