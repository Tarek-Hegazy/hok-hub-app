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
  /** خواص المعدة: بنقارن بيها عشان نعرف الوصف جملة حقيقية ولا مجرد سطر إحصائيات. */
  attributes?:
    { name?: { ar?: string; en?: string } | null; value?: string | number | null }[] | null;
}

/** كلمات النص من غير ترقيم ولا أرقام، وبادئة «ال» مش مؤثرة. */
const words = (raw: string): string[] =>
  raw
    .replace(/[،,.%+、]/g, " ")
    .split(/\s+/)
    .map((word) => word.replace(/^ال/, "").trim())
    .filter(Boolean);

export default function EquipmentDescription({ description, attributes }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const text = decodeUnicodeEscapes(description ?? "").trim();
  if (!text) {
    return null;
  }

  // ٤٦ معدة من ١٢٢ الوصف العربي بتاعها نازل كسطر إحصائيات (زي «سرعة الهجوم»
  // للخنجر) — نفس الأرقام المعروضة فوقها في الخواص. القسم بيتشال لأي وصف
  // مفيهوش ولا كلمة زيادة على أسماء الخواص وقيمها، والجمل الحقيقية بتفضل.
  if (attributes && attributes.length > 0) {
    const statWords = new Set<string>();
    for (const attribute of attributes) {
      const name = attribute?.name;
      const label = (typeof name === "string" ? name : (name?.ar ?? name?.en ?? "")) || "";
      for (const word of words(label)) statWords.add(word);
      for (const word of words(String(attribute?.value ?? ""))) statWords.add(word);
    }
    const proseWords = words(text).filter(
      (word) => !statWords.has(word) && !/^[0-9٠-٩.]+$/.test(word),
    );
    if (proseWords.length === 0) {
      return null;
    }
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
