// src/components/equipments/EquipmentDescription.tsx
//
// قسم «الوصف» في شاشة تفاصيل المعدة: سطر واحد قصير من الداتا
// (equipment.short_description) في نفس صندوق باقي الأقسام.
// بيختفي خالص لو المعدة ملهاش وصف، عشان ميبقاش في صندوق فاضي.

import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import SectionHead from "../shared/SectionHead";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  description?: string | null;
}

export default function EquipmentDescription({ description }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const text = decodeUnicodeEscapes(description ?? "").trim();
  if (!text) {
    return null;
  }

  return (
    <View style={styles.container}>
      <SectionHead title="الوصف" />

      <View style={styles.box}>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 2 },

    box: {
      marginHorizontal: 14,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.tile,
      paddingHorizontal: 11,
      paddingVertical: 10,
    },

    text: {
      fontFamily: APP_FONT.medium,
      fontSize: 11.5,
      lineHeight: 17,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
