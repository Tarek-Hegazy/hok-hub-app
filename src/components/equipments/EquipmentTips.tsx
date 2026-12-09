import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { RADIUS, SPACING } from "../../theme/layout";
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface Props {
  tips: Equipment["tips"];
}

export default function EquipmentTips({ tips }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!tips) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.iconWrapper}>
          <Ionicons name="bulb-outline" size={16} color={theme.accent} />
        </View>
        <Text style={styles.title}>نصيحة الاستخدام</Text>
      </View>

      <Text style={styles.descriptionText}>{decodeUnicodeEscapes(tips)}</Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginHorizontal: SPACING.md,
      marginVertical: SPACING.sm,

      backgroundColor: theme.surface,

      borderRadius: RADIUS.lg,

      borderWidth: 1,
      borderColor: theme.border,

      padding: SPACING.md,
    },

    header: {
      flexDirection: "row",

      alignItems: "center",

      marginBottom: SPACING.sm,

      // paddingBottom: SPACING.sm,

      // borderBottomWidth: 1,
      // borderBottomColor: theme.separator,
    },

    title: {
      ...TYPOGRAPHY.body,

      color: theme.textHighlight,

      marginLeft: SPACING.xs,
    },

    descriptionText: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    iconWrapper: {
      width: 30,
      height: 30,

      borderRadius: 15,

      justifyContent: "center",
      alignItems: "center",

      backgroundColor: theme.badgeBackground,

      marginRight: 8,
    },
  });
