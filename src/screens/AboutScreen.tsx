// src/screens/AboutScreen.tsx
//
// «عن التطبيق» كدليل ملوّن: كارت تعريفي فوق، وبعده أقسام كل واحد بأيقونة
// ولون من الثيم (مش ألوان ثابتة)، ونفس النصوص القانونية اللي كانت قبل كده
// بالنص — التغيير في الشكل بس.

import React, { useMemo, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Updates from "expo-updates";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import AppLogo from "../components/shared/AppLogo";
import PageHeader from "../components/shared/PageHeader";
import Constants from "expo-constants";

// الإصدار بيتقرا من app.json نفسه بدل ما يتكتب هنا — النسخة دي كانت بتفضل
// 1.0.1 بعد ما التطبيق بقى 1.0.2، وده بيخلي الشاشة تقول رقم غلط.
const APP_VERSION = Constants.expoConfig?.version ?? "—";

// الروابط القانونية كانت شاشات موجودة بس مفيش طريق ليها من هنا، فالصفحة دي
// بقت المدخل الطبيعي لها.
const LINKS: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; route: string }[] =
  [
    {
      key: "privacy",
      label: "سياسة الخصوصية",
      icon: "lock-closed-outline",
      route: "PrivacyPolicy",
    },
    {
      key: "terms",
      label: "شروط الاستخدام",
      icon: "document-text-outline",
      route: "TermsOfService",
    },
    { key: "contact", label: "تواصل معنا", icon: "chatbubbles-outline", route: "Contact" },
  ];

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
  // فحص التحديث الهوائي من جوّه التطبيق: من غير الزرار ده المستخدم لازم يقفل
  // ويفتح مرتين وينتظر تنزيل في الخلفية. هنا بيسأل، ينزّل، ويعيد التشغيل.
  const [updateState, setUpdateState] = useState<
    "idle" | "checking" | "downloading" | "uptodate" | "error"
  >("idle");

  const checkForUpdate = async () => {
    if (Platform.OS === "web" || !Updates.isEnabled) {
      setUpdateState("error");
      return;
    }
    try {
      setUpdateState("checking");
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        setUpdateState("uptodate");
        return;
      }
      setUpdateState("downloading");
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      setUpdateState("error");
    }
  };

  const updateLabel =
    updateState === "checking"
      ? "بيدوّر على تحديث…"
      : updateState === "downloading"
        ? "بينزّل التحديث…"
        : updateState === "uptodate"
          ? "التطبيق محدّث بالفعل"
          : updateState === "error"
            ? "تعذّر التحقق — جرّب تاني"
            : "تحقق من التحديث";
  const navigation = useNavigation<{
    navigate: (name: string, params?: object) => void;
    goBack: () => void;
  }>();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      {/* هيدر موحّد زي باقي الشاشات — قبل كده كانت بتاخد هيدر الـnavigator
          وكان شكله مختلف عن التطبيق كله. */}
      <PageHeader
        title="عن التطبيق"
        leading={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-forward" size={26} color={theme.primary} />
          </TouchableOpacity>
        }
        // فاصل بيسحب الفراغ لآخر الشمال. صف الهيدر `space-between`: بسهم
        // وعنوان ومفيش عنصر تالت، العنوان كان بيتزق لآخر الشمال بعيد عن السهم.
        // ده إصلاح محلي للشاشة دي — مش بلمس الهيدر المشترك.
        right={<View style={{ flex: 1 }} />}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <AppLogo size={62} />
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>HOK Hub</Text>
            <Text style={styles.heroSub}>
              تطبيق عربي مستقل لمرافقة لاعبي Honor of Kings، ويوفر أدوات ومعلومات تساعد على استكشاف
              محتوى اللعبة.
            </Text>
            <View style={styles.versionPill}>
              <Text style={styles.versionText}>الإصدار {APP_VERSION}</Text>
            </View>
            <View style={styles.trialPill}>
              <Text style={styles.trialText}>نسخة التجربة — تحديث ٢</Text>
            </View>
            <TouchableOpacity
              style={styles.updateButton}
              onPress={() => void checkForUpdate()}
              accessibilityRole="button"
              accessibilityLabel={updateLabel}
              disabled={updateState === "checking" || updateState === "downloading"}
            >
              <Ionicons name="refresh-outline" size={13} color={theme.primary} />
              <Text style={styles.updateText}>{updateLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.disclaimerCard}>
          <Text style={styles.disclaimerText}>
            هوك هب تطبيق غير رسمي من صنع المعجبين. غير تابع أو معتمد من Tencent أو TiMi أو Level
            Infinite. أسماء اللعبة والعلامات التجارية ملك أصحابها.
          </Text>
        </View>

        <View style={styles.linksCard}>
          {LINKS.map((link, index) => (
            <TouchableOpacity
              key={link.key}
              onPress={() => navigation.navigate(link.route)}
              accessibilityRole="button"
              style={[styles.linkRow, index > 0 && styles.linkRowDivider]}
            >
              {/* RTL: الأيقونة على اليمين، النص جنبها، والسهم على أقصى الشمال. */}
              <Ionicons name={link.icon} size={16} color={theme.primary} />
              <Text style={styles.linkLabel}>{link.label}</Text>
              <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {SECTIONS.map((section) => {
          const tint = section.tint(theme);
          return (
            <View key={section.key} style={styles.card}>
              <View style={styles.cardHead}>
                <View
                  style={[
                    styles.iconDisc,
                    { backgroundColor: tint + "1A", borderColor: tint + "33" },
                  ]}
                >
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
    versionPill: {
      alignSelf: "flex-start",
      marginTop: 2,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    versionText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textMuted,
    },
    trialPill: {
      alignSelf: "flex-start",
      marginTop: 2,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldRim,
      backgroundColor: theme.goldWash,
    },
    trialText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.goldBright,
      writingDirection: "rtl",
    },
    updateButton: {
      alignSelf: "flex-start",
      marginTop: 6,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      minHeight: 30,
    },
    updateText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    disclaimerCard: {
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    disclaimerText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 19,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    linksCard: {
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    linkRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 48,
      paddingHorizontal: SPACING.md,
    },
    linkRowDivider: {
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
    },
    linkLabel: {
      flex: 1,
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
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
