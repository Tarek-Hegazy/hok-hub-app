// src/components/explore/GameInfoPlaceholder.tsx
//
// كارت «اللعبة» في صفحة «استكشف المزيد».
//
// مقصود إنه فاضي: المحتوى بتاعه هيتملى من فريق المحتوى في ملف منفصل، فالكارت
// ده مكوّن مستقل مابيقراش من أي مصدر ومابيعتمدش على أي حاجة تانية — أي حد
// هيشتغل على محتواه يعدّل الملف ده لوحده من غير ما يلمس الصفحة.
//
// لما المحتوى يبقى جاهز: استبدل الجسم (body) بمحتواه، أو استورد مكوّن المحتوى
// هنا وسيبه هو اللي يعرض. الشكل الخارجي (الكارت + الهيدر) يفضل زي ما هو.

import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";

export default function GameInfoPlaceholder() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.iconDisc}>
          <Ionicons name="information-circle-outline" size={16} color={theme.primary} />
        </View>
        <Text style={styles.title}>اللعبة</Text>
      </View>
      <Text style={styles.body}>
        المحتوى ده لسه فاضي. هيتحط هنا شرح اللعبة وأي حاجة عنها، وجاي من فريق المحتوى في ملف مستقل.
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    iconDisc: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.primary + "1A",
      borderWidth: BORDER.hairline,
      borderColor: theme.primary + "33",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    body: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
  });
