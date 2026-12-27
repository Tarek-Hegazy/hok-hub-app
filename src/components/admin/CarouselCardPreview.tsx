// src/components/admin/CarouselCardPreview.tsx
//
// معاينة حيّة لكارت الكاروسيل جوه شاشة تعديل الشريحة: نفس الترتيب اللي
// الرئيسية بترسمه (صورة → سكريم → شارة → عنوان → عنوان فرعي → سطور → زرار)
// بالمقاسات نفسها بنسبة من عرض الكارت. الأدمن بيشوف اللي بيكتبه قبل ما يحفظ
// بدل ما يحفظ ويرجع للرئيسية يكتشف إن حاجة مش ظاهرة.
//
// المقاسات محسوبة بنفس معادلات FeaturedCarousel (boxWidth * 0.058 للعنوان،
// *0.034 للسطور...) عشان المعاينة تطابق الشكل النهائي مش تقرّب منه.

import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import ImageWithFallback from "../shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { RADIUS, SPACING } from "../../theme/layout";

export type PreviewDraft = {
  title?: string | null;
  subtitle?: string | null;
  image_url?: string | null;
  badge_text?: string | null;
  button_text?: string | null;
  bullets?: string[] | null;
};

/** نسبة كارت الرئيسية: ٤٠٠×١٦٥ (٢.٤٢). */
const CARD_RATIO = 400 / 165;

export default function CarouselCardPreview({
  draft,
  width,
}: {
  draft: PreviewDraft;
  width: number;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const boxWidth = Math.max(240, Math.round(width));
  const boxHeight = Math.round(boxWidth / CARD_RATIO);
  const compact = boxWidth < 360;

  const title = (draft.title ?? "").trim();
  const subtitle = (draft.subtitle ?? "").trim();
  const badge = (draft.badge_text ?? "").trim();
  const button = (draft.button_text ?? "").trim();
  // نفس قواعد الكارت الحقيقي: السطر اللي بيكرر العنوان الفرعي بيتشال،
  // وأكتر من ٤ سطور بيتقصروا (بيدخلوا تحت الزرار).
  const norm = (v: string) => v.trim().replace(/\s+/g, " ");
  const bullets = (draft.bullets ?? [])
    .map((line) => (line ?? "").trim())
    .filter((line) => line.length > 0 && (!subtitle || norm(line) !== norm(subtitle)))
    .slice(0, 4);
  const hasText = Boolean(title || subtitle || bullets.length);

  const titleSize = Math.round(Math.min(23, Math.max(compact ? 12.5 : 14, boxWidth * 0.058)));
  const titleLine = Math.round(Math.min(32, Math.max(compact ? 18 : 20, boxWidth * 0.081)));
  const subSize = Math.round(Math.min(14, Math.max(compact ? 9.5 : 10.5, boxWidth * 0.036)));
  const subLine = Math.round(Math.min(21, Math.max(compact ? 13.5 : 15, boxWidth * 0.052)));
  const bulletSize = Math.round(Math.min(13.5, Math.max(compact ? 9 : 10, boxWidth * 0.034)));
  const bulletLine = Math.round(Math.min(20, Math.max(compact ? 13 : 15, boxWidth * 0.05)));

  return (
    <View style={[styles.card, { width: boxWidth, height: boxHeight }]}>
      {draft.image_url ? (
        <ImageWithFallback uri={draft.image_url} style={styles.image} contentFit="cover" />
      ) : (
        <View style={[styles.image, styles.imageEmpty]}>
          <Text style={styles.emptyText}>من غير صورة</Text>
        </View>
      )}

      {hasText ? (
        <LinearGradient
          pointerEvents="none"
          colors={theme.scrimArtText}
          locations={[0, 0.3, 0.42, 0.5, 0.58, 1]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 0 }}
          style={styles.scrim}
        />
      ) : null}

      {hasText ? (
        <View style={styles.textBlock}>
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
          {title ? (
            <Text
              numberOfLines={2}
              style={[styles.title, { fontSize: titleSize, lineHeight: titleLine }]}
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text
              numberOfLines={2}
              style={[styles.subtitle, { fontSize: subSize, lineHeight: subLine }]}
            >
              {subtitle}
            </Text>
          ) : null}
          {bullets.map((line) => (
            <View key={line} style={styles.bulletRow}>
              <View style={styles.bulletDot} />
              <Text
                numberOfLines={1}
                style={[styles.bullet, { fontSize: bulletSize, lineHeight: bulletLine }]}
              >
                {line}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {button ? (
        <View style={styles.ctaWrap} pointerEvents="none">
          <LinearGradient
            colors={theme.ctaGradientOnImage}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cta}
          >
            <Text style={styles.ctaText}>{button}</Text>
          </LinearGradient>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      overflow: "hidden",
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: theme.goldRimStrong,
      backgroundColor: theme.surface,
      alignSelf: "center",
    },
    image: { width: "100%", height: "100%" },
    imageEmpty: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.surfaceElevated,
    },
    emptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    scrim: { position: "absolute", top: 0, right: 0, bottom: 0, width: "100%" },
    textBlock: {
      position: "absolute",
      top: SPACING.sm,
      right: SPACING.md,
      bottom: SPACING.sm,
      width: "60%",
      justifyContent: "flex-start",
      alignItems: "flex-end",
      overflow: "hidden",
      gap: 2,
    },
    badge: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 2,
      marginBottom: 4,
    },
    badgeText: {
      fontSize: TYPE.caption,
      fontFamily: APP_FONT.semibold,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    title: {
      color: theme.onImage,
      fontFamily: APP_FONT.bold,
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      color: theme.onImage,
      opacity: 0.88,
      fontFamily: APP_FONT.medium,
      textAlign: "right",
      writingDirection: "rtl",
    },
    bulletRow: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "flex-end" },
    bulletDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: theme.onImage,
      marginLeft: 6,
    },
    bullet: {
      color: theme.onImage,
      fontFamily: APP_FONT.semibold,
      textAlign: "right",
      writingDirection: "rtl",
    },
    ctaWrap: { position: "absolute", left: SPACING.lg, bottom: 8, borderRadius: RADIUS.pill },
    cta: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 30,
      paddingHorizontal: 12,
      borderRadius: RADIUS.pill,
    },
    ctaText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      lineHeight: 17,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
  });
