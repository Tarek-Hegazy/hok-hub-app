// src/screens/AboutScreen.tsx
//
// «عن التطبيق» كدليل ملوّن: كارت تعريفي فوق، وبعده أقسام كل واحد بأيقونة
// ولون من الثيم (مش ألوان ثابتة)، ونفس النصوص القانونية اللي كانت قبل كده
// بالنص — التغيير في الشكل بس.

import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import CustomHeader from "../components/shared/CustomHeader";
import AppLogo from "../components/shared/AppLogo";

type Section = {
  key: string;
  title: string;
  body: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: (theme: ThemeColors) => string;
};

const SECTIONS: Section[] = [
  {
    key: "independent",
    title: "تطبيق مستقل",
    body: "HOK Hub غير تابع لشركة Tencent أو Level Infinite أو معتمد منهما. أسماء اللعبة وشعاراتها وعلاماتها التجارية مملوكة لأصحابها.",
    icon: "shield-checkmark-outline",
    tint: (theme) => theme.primary,
  },
  {
    key: "content",
    title: "المحتوى والميزات",
    body: "قد يعرض التطبيق معلومات عن الأبطال والتجهيزات والتعويذات والتصويت المجتمعي. قد تتغير بيانات اللعبة، لذلك لا نضمن أن كل معلومة تعكس أحدث تحديث رسمي.",
    icon: "albums-outline",
    tint: (theme) => theme.info,
  },
  {
    key: "account",
    title: "الحساب والبيانات",
    body: "تُستخدم بيانات الحساب والملف الشخصي والاختيارات التي تحفظها لتشغيل ميزات التطبيق ومزامنتها. تواصل معنا من صفحة التواصل للاستفسار عن بياناتك أو طلب المساعدة.",
    icon: "person-circle-outline",
    tint: (theme) => theme.success,
  },
];

export default function AboutScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <CustomHeader title="عن التطبيق" subtitle="HOK Hub" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <AppLogo size={62} />
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>HOK Hub</Text>
            <Text style={styles.heroSub}>
              تطبيق عربي مستقل لمرافقة لاعبي Honor of Kings، ويوفر أدوات ومعلومات تساعد على استكشاف محتوى اللعبة.
            </Text>
          </View>
        </View>

        {SECTIONS.map((section) => {
          const tint = section.tint(theme);
          return (
            <View key={section.key} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={[styles.iconDisc, { backgroundColor: tint + "1A", borderColor: tint + "33" }]}>
                  <Ionicons name={section.icon} size={16} color={tint} />
                </View>
                <Text style={styles.cardTitle}>{section.title}</Text>
              </View>
              <Text style={styles.cardBody}>{section.body}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, gap: SPACING.sm },
    heroCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    heroText: { flex: 1, gap: 3 },
    heroTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    heroSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    card: {
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    cardHead: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    iconDisc: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
    },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    cardBody: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
  });
