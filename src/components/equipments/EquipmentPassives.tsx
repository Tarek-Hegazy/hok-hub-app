import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { APP_FONT } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import SectionHead from "../shared/SectionHead";
import { RADIUS, BORDER } from "../../theme/layout";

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
      <SectionHead title="القدرة الكامنة" />

      <View style={styles.stack}>
        {passives.map((passive, index) => (
          <View key={index} style={styles.card}>
            <Text style={styles.passiveName}>
              {decodeUnicodeEscapes(passive.name?.ar || passive.name?.en)}
            </Text>
            <Text style={styles.passiveDescription}>
              {decodeUnicodeEscapes(passive.description?.ar || passive.description?.en)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 2 },

    stack: {
      paddingHorizontal: 14,
      gap: 8,
    },

    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.tile,
      paddingHorizontal: 11,
      paddingVertical: 10,
    },

    passiveName: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      lineHeight: 19,
      color: theme.goldBright,
      textAlign: "right",
    },

    passiveDescription: {
      marginTop: 2,
      fontFamily: APP_FONT.medium,
      fontSize: 11.5,
      lineHeight: 17,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
