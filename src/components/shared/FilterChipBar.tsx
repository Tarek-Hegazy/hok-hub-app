// src/components/shared/FilterChipBar.tsx
//
// شريط فلاتر واحد مقفول: كل الشرايط في مستطيل واحد بحد ذهبي رفيع، خلفياتهم
// شفافة، بينهم فواصل رفيعة، والنشط بس اللي خلفيته ملوّنة. الهدف إنه ياخد صف
// واحد بدل صفّين ويوفّر مساحة أول كل شاشة.
//
// المقاسات كلها نسبة من عرض الشاشة (مش px ثابتة)، وفيه slot جنبه على الشمال
// لزرار طريقة العرض عشان الشريط مايزقوش برّه الشاشة.

import React, { useMemo } from "react";
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  /** عنصر جنب الشريط (زرار طريقة العرض مثلًا) — بياخد مساحته الثابتة. */
  trailing?: React.ReactNode;
  accessibilityLabel?: string;
}

export default function FilterChipBar({ options, value, onChange, trailing, accessibilityLabel }: Props) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  // كل المقاسات نسبة من عرض الشاشة: على شاشة كبيرة بيكبر، وعلى ٣٦٠px يصغر
  // من غير ما النص يبقى مضغوط لدرجة مش مقروءة.
  const styles = useMemo(() => createStyles(theme, width), [theme, width]);

  return (
    <View style={styles.row}>
      <View style={styles.bar} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
        {options.map((option, index) => {
          const active = option === value;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.chip, index > 0 && styles.chipDivider, active && styles.chipActive]}
            >
              <Text numberOfLines={1} style={[styles.chipText, active && styles.chipTextActive]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors, width: number) => {
  // ٣٦٠px → ١١.٥ · ٤٣٠px → ١٣.٧ · ٧٦٨px (تابلت) → ١٤ (بحد أقصى)
  const fontSize = Math.min(14, Math.max(11, (width / 430) * 13.5));
  const padV = Math.min(9, Math.max(6, (width / 430) * 8));
  return StyleSheet.create({
    // البادينج من تحت بس (٢–٣px) عشان الشريط مايلزقش في الكارت اللي تحته.
    row: { flexDirection: "row-reverse", alignItems: "center", gap: 8, paddingBottom: 3 },
    bar: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row-reverse",
      alignItems: "stretch",
      borderWidth: 1,
      borderColor: theme.goldHairline,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: theme.card,
    },
    chip: {
      flex: 1,
      minWidth: 0,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: padV,
      paddingHorizontal: 2,
    },
    chipDivider: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: theme.goldHairline },
    chipActive: { backgroundColor: theme.primaryFill },
    chipText: {
      fontFamily: APP_FONT.semibold,
      fontSize,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    chipTextActive: { fontFamily: APP_FONT.bold, color: theme.onPrimaryFill },
    trailing: { flexShrink: 0 },
  });
};
