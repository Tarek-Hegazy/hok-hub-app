import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import AppLogo from "../shared/AppLogo";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";

/**
 * بوستر المشاركة: إطار مصمّم بيتحط جواه محتوى الأداة.
 *
 * الفكرة: مش سكرين شوت لصفحة — ده بوستر بترويسة فيها لوجو التطبيق واسم الأداة
 * وسطر «جرّب أداة … من تطبيق هوك هاب»، ومحتوى الأداة في النص، وتحت سطر
 * المتجر وزرار التحميل. المحتوى بيتعمله compose من بيانات الشاشة الحقيقية.
 *
 * لسه بيترسم على الشاشة (view) — تحويله لصورة بيحتاج موديول كابتشر، وده
 * البند الوحيد الناقص (موثّق في تقرير التاسك).
 */

/** مكان لينك المتجر — لما يبقى فيه لينك حقيقي بيتغيّر هنا بس. */
export const STORE_LINK: string | null = null;
export const STORE_APP_NAME = "HOK Hub";

export default function SharePoster({
  title,
  tagline,
  children,
}: {
  title: string;
  /** سطر «جرّب أداة … من تطبيق هوك هاب» */
  tagline: string;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.poster,
        { backgroundColor: theme.background, borderColor: theme.goldHairline },
      ]}
    >
      <View style={styles.head}>
        <AppLogo size={44} />
        <View style={styles.headText}>
          <Text style={[styles.brand, { color: theme.textPrimary }]}>HOK Hub</Text>
          <Text style={[styles.title, { color: theme.primary }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      </View>

      <Text style={[styles.tagline, { color: theme.textSecondary }]}>{tagline}</Text>

      <View style={[styles.body, { borderColor: theme.goldHairline }]}>{children}</View>

      <View style={[styles.footer, { borderTopColor: theme.goldHairline }]}>
        <View style={styles.footerText}>
          <Text style={[styles.storeLine, { color: theme.textPrimary }]}>
            {`حمّل التطبيق: ${STORE_APP_NAME} على Google Play`}
          </Text>
          <Text style={[styles.storeHint, { color: theme.textMuted }]}>
            {STORE_LINK ? STORE_LINK : `ابحث في المتجر عن «${STORE_APP_NAME}»`}
          </Text>
        </View>
        <View
          style={[
            styles.downloadButton,
            { backgroundColor: theme.primaryFill, borderColor: theme.primary },
          ]}
        >
          <Ionicons name="download-outline" size={15} color={theme.onPrimaryFill} />
          <Text style={[styles.downloadText, { color: theme.onPrimaryFill }]}>تحميل</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    width: 390,
    borderRadius: RADIUS.card,
    borderWidth: BORDER.hairline,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
  },
  head: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
  headText: { flex: 1, alignItems: "flex-end" },
  brand: { fontFamily: APP_FONT.bold, fontSize: TYPE.body, writingDirection: "ltr" },
  title: {
    fontFamily: APP_FONT.bold,
    fontSize: TYPE.section,
    textAlign: "right",
    writingDirection: "rtl",
  },
  tagline: {
    fontFamily: APP_FONT.regular,
    fontSize: TYPE.label,
    textAlign: "right",
    writingDirection: "rtl",
    lineHeight: 19,
  },
  body: {
    borderTopWidth: BORDER.hairline,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
  },
  footer: {
    marginTop: SPACING.xs,
    borderTopWidth: BORDER.hairline,
    paddingTop: SPACING.sm,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  footerText: { flex: 1, alignItems: "flex-end" },
  storeLine: {
    fontFamily: APP_FONT.medium,
    fontSize: TYPE.caption + 1,
    textAlign: "right",
    writingDirection: "rtl",
  },
  storeHint: {
    fontFamily: APP_FONT.regular,
    fontSize: TYPE.caption,
    textAlign: "right",
    writingDirection: "rtl",
  },
  downloadButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: SPACING.md,
    minHeight: 34,
    borderRadius: RADIUS.pill,
    borderWidth: BORDER.hairline,
  },
  downloadText: { fontFamily: APP_FONT.bold, fontSize: TYPE.caption + 1, writingDirection: "rtl" },
});
