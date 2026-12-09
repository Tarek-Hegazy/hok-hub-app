import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface Props {
  tags?: string[] | null;
}

const translateTag = (tag: string): string => {
  const map: Record<string, string> = {
    movement: "حركة",
    boots: "أحذية",
    jungle: "أدغال",
    roaming: "تجوال",

    attack_speed: "سرعة هجوم",
    physical_attack: "هجوم بدني",
    magical_attack: "هجوم سحري",

    cooldown: "تقليل التبريد",
    cooldown_reduction: "تقليل التبريد",

    defense: "دفاع",
    physical_defense: "دفاع بدني",
    magical_defense: "دفاع سحري",

    health: "صحة",
    mana: "مانا",

    tank: "تانك",
    fighter: "مقاتل",
    assassin: "سفاح",
    marksman: "رامي",
    mage: "ساحر",
    support: "داعم",

    crit: "ضربة حرجة",
    critical: "حرج",

    lifesteal: "سرقة حياة",
    magical_lifesteal: "سرقة حياة سحرية",

    sustain: "استدامة",
    mobility: "حركة عالية",

    vision: "كشف رؤية",
    shield: "درع",
    healing: "علاج",

    active: "مهارة نشطة",
    passive: "تأثير سلبي",

    burst: "ضرر انفجاري",
    poke: "مضايقة",
    utility: "مساندة",

    basic_attack: "هجمات أساسية",
  };

  return map[tag] || tag;
};

export default function EquipmentTags({ tags }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!tags?.length) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* <Text style={styles.title}>التصنيفات</Text> */}

      <View style={styles.tagsContainer}>
        {tags.map((rawTag, index) => {
          const tag = decodeUnicodeEscapes(rawTag);
          return (
            <View key={`${tag}-${index}`} style={styles.tag}>
              <Text style={styles.tagText}>{translateTag(tag)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginHorizontal: 16,
      // marginTop: 4,
      marginBottom: 12,
    },

    title: {
      ...TYPOGRAPHY.caption,
      fontSize: 13,
      color: theme.textHighlight,
      marginBottom: 8,
    },

    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
    },

    tag: {
      paddingHorizontal: 10,
      paddingVertical: 5,

      borderRadius: 999,

      backgroundColor: theme.badgeBackground,

      borderWidth: 1,
      borderColor: theme.border,
    },

    tagText: {
      ...TYPOGRAPHY.chip,
      fontSize: 11,
      color: theme.textPrimary,
    },
  });
