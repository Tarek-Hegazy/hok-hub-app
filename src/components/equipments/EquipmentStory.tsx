import React, { useMemo } from "react";
import { Text, StyleSheet } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

interface Props {
  story: Equipment["story"];
}

export default function EquipmentStory({ story }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!story?.ar) {
    return null;
  }

  return <Text style={styles.descriptionText}>{story.ar}</Text>;
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    descriptionText: {
      ...TYPOGRAPHY.body,
      marginBottom: 20,
      writingDirection: "rtl",
      color: theme.textSecondary,
      paddingHorizontal: 20,
    },
  });
