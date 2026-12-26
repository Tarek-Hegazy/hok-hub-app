import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import SectionHead from "../shared/SectionHead";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  tags?: string[] | null;
  /** بديل للـtags لما تبقى فاضية: تصنيف المعدة من الداتا (عربي/إنجليزي). */
  category?: { ar: string; en: string }[] | null;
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

export default function EquipmentTags({ tags, category }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  // الـtags هي المصدر الأساسي. لو فاضية، بنعرض category كشيب واحد بنفس الشكل
  // بدل ما القسم يختفي والشاشة تفضل فاضية (طلب طارق ٢٦ ديسمبر).
  const labels: string[] = tags?.length
    ? tags.map((rawTag) => translateTag(decodeUnicodeEscapes(rawTag)))
    : (category ?? [])
        .map((entry) => decodeUnicodeEscapes(entry?.ar || entry?.en || "").trim())
        .filter((label) => label.length > 0);

  if (labels.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <SectionHead title="التصنيفات" />

      <View style={styles.tagsContainer}>
        {labels.map((label, index) => (
          <View key={`${label}-${index}`} style={styles.tag}>
            <Text style={styles.tagText}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 2 },

    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      paddingHorizontal: 14,
    },

    tag: {
      paddingHorizontal: 11,
      paddingVertical: 4,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.backgroundSecondary,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },

    tagText: {
      fontFamily: APP_FONT.medium,
      fontSize: 11,
      lineHeight: 16,
      color: theme.sectionSubtitle,
    },
  });
