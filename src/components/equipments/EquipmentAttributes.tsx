import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { decodeUnicodeEscapes } from "../heroes/heroData";

const ATTRIBUTE_ICONS: {
  [key: string]: React.ComponentProps<typeof Ionicons>["name"];
} = {
  "Physical Attack": "barbell-outline",
  "Magic Power": "flash-outline",
  "Attack Speed": "rocket-outline",
  "Movement Speed": "walk-outline",
  HP: "heart-outline",
  "Physical Defense": "shield-outline",
  "Magic Defense": "shield-checkmark-outline",
  "Cooldown Reduction": "hourglass-outline",
  Lifesteal: "water-outline",
  "Crit Chance": "aperture-outline",
};

interface Props {
  attributes: Equipment["attributes"];
  cost: Equipment["cost"];
}

export default function EquipmentAttributes({ attributes, cost }: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  return (
    <View style={styles.container}>
      {cost && (
        <View style={styles.costChip}>
          <Ionicons name="cash-outline" size={14} color={theme.accent} />
          <Text style={styles.costValue}>{cost}</Text>
        </View>
      )}

      {attributes?.map((attr, index) => {
        const iconName =
          ATTRIBUTE_ICONS[attr.name?.en || ""] || "help-circle-outline";

        return (
          <View key={`${attr.name?.en}-${index}`} style={styles.attrChip}>
            <Ionicons name={iconName} size={14} color={theme.primary} />

            <Text style={styles.attrName}>{decodeUnicodeEscapes(attr.name?.ar)}</Text>

            <Text style={styles.statValue}>{attr.value}</Text>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",

      justifyContent: "center",

      gap: 8,

      paddingHorizontal: 15,

      marginBottom: 10,
    },

    attrChip: {
      flexDirection: "row-reverse",

      alignItems: "center",

      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: 999,

      paddingHorizontal: 10,
      paddingVertical: 5,
    },

    costChip: {
      flexDirection: "row-reverse",

      alignItems: "center",

      backgroundColor: theme.badgeBackground,

      borderWidth: 1,
      borderColor: theme.accent,

      borderRadius: 999,

      paddingHorizontal: 12,
      paddingVertical: 5,
    },

    costValue: {
      ...TYPOGRAPHY.chip,

      color: theme.accent,

      marginRight: 4,
    },

    attrName: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,

      marginRight: 5,
      writingDirection: "rtl",
    },

    statValue: {
      ...TYPOGRAPHY.chip,

      color: theme.primary,

      marginRight: 5,
    },
  });
