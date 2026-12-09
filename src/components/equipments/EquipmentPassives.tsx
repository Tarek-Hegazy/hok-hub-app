import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { RADIUS, SPACING } from "../../theme/layout";
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface Props {
  passives: Equipment["passives"];
}

export default function EquipmentPassives({ passives }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!passives || passives.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.mainTitle}>القدرة الكامنة</Text>
      {passives.map((passive, index) => (
        <View
          key={index}
          // لا نضيف خط فاصل لآخر عنصر
          style={styles.passiveItem}
        >
          <Text style={styles.passiveDescription}>
            <Text style={styles.passiveName}>{decodeUnicodeEscapes(passive.name?.ar)}: </Text>
            {decodeUnicodeEscapes(passive.description?.ar)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginHorizontal: 16,
      marginVertical: 6,

      backgroundColor: theme.surface,

      borderRadius: 14,

      borderWidth: 1,
      borderColor: theme.border,

      padding: 12,
    },

    mainTitle: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textHighlight,

      marginBottom: 10,
    },

    passiveItem: {
      marginBottom: SPACING.sm,

      padding: SPACING.sm,

      borderRadius: RADIUS.md,

      backgroundColor: theme.badgeBackground,
      borderWidth: 1,
      borderColor: theme.border,
    },

    passiveName: {
      ...TYPOGRAPHY.caption,

      color: theme.accent,
    },

    passiveDescription: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      // textAlign: "right",
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 22,
    },
  });
