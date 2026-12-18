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
    <View style={styles.empty}>
      <Ionicons name="document-text-outline" size={15} color={theme.textMuted} />
      <Text style={styles.body}>
        القسم ده لسه فاضي. المحتوى بتاعه هيتكتب هنا في ملف مستقل، من غير ما حد يلمس الصفحة.
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    empty: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      paddingVertical: SPACING.md,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderStyle: "dashed",
      borderColor: theme.goldHairline,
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
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
  });
