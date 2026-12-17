import React, { useMemo } from "react";
import { View, Text, StyleSheet, I18nManager } from "react-native";
import { APP_FONT } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import SectionHead from "../shared/SectionHead";
import { RADIUS, BORDER } from "../../theme/layout";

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
      <SectionHead title="نصيحة الاستخدام" />

      <View style={styles.tips}>
        <View style={styles.bar} />
        <Text style={styles.text}>{decodeUnicodeEscapes(tips)}</Text>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 2 },

    tips: {
      flexDirection: I18nManager.isRTL ? "row" : "row-reverse",
      gap: 9,
      marginHorizontal: 14,
      padding: 11,
      borderRadius: RADIUS.tile,
      backgroundColor: theme.goldWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },

    bar: {
      width: 3,
      borderRadius: 2,
      backgroundColor: theme.primary,
    },

    text: {
      flex: 1,
      fontFamily: APP_FONT.medium,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
