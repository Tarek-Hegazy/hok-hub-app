import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { APP_FONT } from "../../theme/typography";
import { displayAttributeName } from "../../lib/attributeNames";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import { RADIUS, BORDER } from "../../theme/layout";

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
          <Ionicons name="cash-outline" size={14} color={theme.onPrimaryFill} />
          <Text style={styles.costValue}>{cost}</Text>
        </View>
      )}

      {attributes?.map((attr, index) => {
        const iconName = ATTRIBUTE_ICONS[attr.name?.en || ""] || "help-circle-outline";

        return (
          <View key={`${attr.name?.en}-${index}`} style={styles.attrChip}>
            <Ionicons name={iconName} size={14} color={theme.primary} />

            <Text style={styles.attrName}>
              {displayAttributeName(
                decodeUnicodeEscapes(attr.name?.ar || attr.name?.en),
              )}
            </Text>

            <Text style={styles.statValue}>{attr.value}</Text>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (theme: ThemeColors, _mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 7,
      paddingHorizontal: 14,
    },

    costChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      height: 30,
      paddingHorizontal: 12,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },

    costValue: {
      fontFamily: APP_FONT.bold,
      fontSize: 12,
      lineHeight: 18,
      color: theme.onPrimaryFill,
    },

    attrChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      height: 30,
      paddingHorizontal: 11,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.separator,
    },

    attrName: {
      fontFamily: APP_FONT.medium,
      fontSize: 11,
      lineHeight: 16,
      color: theme.sectionSubtitle,
    },

    statValue: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      lineHeight: 16,
      color: theme.goldBright,
      writingDirection: "ltr",
    },
  });
