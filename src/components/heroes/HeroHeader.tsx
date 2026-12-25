import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { CHIP } from "../../theme/chips";
import { getLaneLabels, getRoleLabels, getTopHeroStats, localizedText } from "./heroData";
import { getTierColor } from "../../theme/tierColors";
import ImageWithFallback from "../shared/ImageWithFallback";
import HeroHexagon from "./HeroHexagon";
import { APP_FONT } from "../../theme/typography";

interface Props {
  hero: Hero;
}

function colorWithAlpha(color: string, alpha: number): string {
  const hex = color.match(/^#([\da-f]{6})$/i)?.[1];
  if (!hex) return color;
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return `rgba(${red},${green},${blue},${alpha})`;
}

export default function HeroHeader({ hero }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const difficulty = hero.difficulty || 0;
  const labels = [...getRoleLabels(hero.role), ...getLaneLabels(hero.lane)];
  const stats = getTopHeroStats(hero);
  const headlineStats = stats.filter(
    (stat) =>
      stat.label === "نسبة الفوز" ||
      stat.label === "نسبة الاختيار" ||
      stat.label === "نسبة الحظر",
  );
  const secondaryStats = stats.filter((stat) => !headlineStats.includes(stat));

  return (
    <View style={styles.container}>
      <View style={styles.heroImage}>
        <ImageWithFallback
          uri={hero.full_image_url || hero.image_url}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          // صور تفاصيل الأبطال ١٢٧٥×٧١٨ (≈٣.٥ ميجا في الرام وهي مفكوكة).
          // بنسيبها على الديسك بدل كاش الرام: الصورة بتتعرض مرة واحدة في
          // الشاشة، ومش محتاجين نحتفظ بيها في الرام بعد ما تسيب الشاشة.
          cachePolicy="disk"
        />
        {/* تدريج ٢px بلون الثيم بس — مفيش أي تغميق على الصورة نفسها. */}
        <LinearGradient
          pointerEvents="none"
          colors={[theme.background, colorWithAlpha(theme.background, 0)]}
          style={styles.topScrim}
        />
        <LinearGradient
          colors={[
            colorWithAlpha(theme.background, 0),
            colorWithAlpha(theme.background, 0.08),
            colorWithAlpha(theme.background, 0.4),
            colorWithAlpha(theme.background, 0.82),
            theme.background,
          ]}
          locations={[0, 0.35, 0.65, 0.9, 1]}
          style={styles.gradient}
        />
      </View>

      <View style={styles.content}>
        <View style={styles.nameRow}>
          <View style={[styles.tierBadge, { borderColor: getTierColor(hero.tier, theme) }]}>
            <Text style={[styles.tierText, { color: getTierColor(hero.tier, theme) }]}>
              {hero.tier || "-"}
            </Text>
          </View>

          <View style={styles.heroInfo}>
            <Text style={styles.heroName} numberOfLines={2}>
              {localizedText(hero.name, "بطل")}
              {localizedText(hero.name?.en) ? (
                <Text style={styles.heroNameEn}> - {localizedText(hero.name?.en)}</Text>
              ) : null}
            </Text>

            {!!localizedText(hero.hero_title) && (
              <Text style={styles.heroTitle}>{localizedText(hero.hero_title)}</Text>
            )}
          </View>
          {!!headlineStats.length && (
            <View style={styles.headlineStats}>
              {headlineStats.map((stat) => (
                <View key={stat.label} style={styles.headlineStat}>
                  <Text
                    accessibilityLabel={stat.label}
                    style={styles.headlineStatLabel}
                    numberOfLines={1}
                  >
                    {stat.label.replace("نسبة ", "")}
                  </Text>
                  <Text style={styles.headlineStatValue}>{stat.value}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* <View style={styles.roleContainer}>
          <Text style={styles.roleText}>
            {hero.role?.map((r) => r.ar).join(" • ")}
          </Text>

          <Text style={styles.separator}>•</Text>

          <Text style={styles.roleText}>
            {hero.lane?.map((l) => l.ar).join(" • ")}
          </Text>
        </View> */}

        {/* {!!hero.hero_tags?.length && (
          <View style={styles.hexRow}>
          <View style={styles.hexSide}>
        <View style={styles.tagsContainer}>
            {hero.hero_tags.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )} */}

        <View style={styles.hexRow}>
          <View style={styles.hexSide}>
            <View style={styles.tagsContainer}>
              {labels.map((label, index) => (
                <View key={`${label.en || label.ar || "tag"}-${index}`} style={styles.tag}>
                  <Text style={styles.tagText} numberOfLines={1}>
                    {label.ar || label.en}
                  </Text>
                </View>
              ))}
              {secondaryStats.map((stat) => (
                <View key={stat.label} style={styles.secondaryStat}>
                  <Text style={styles.secondaryStatLabel} numberOfLines={1}>
                    {stat.label}
                  </Text>
                  <Text style={styles.secondaryStatValue}>{stat.value}</Text>
                </View>
              ))}
            </View>

            <View style={styles.difficultySection}>
              <View style={styles.difficultyHeading}>
                <Text style={styles.difficultyLabel}>الصعوبة</Text>
                <Text style={styles.difficultyValue}>{difficulty}/5</Text>
              </View>

              <View style={styles.difficultyBar}>
                {[1, 2, 3, 4, 5].map((item) => (
                  <View
                    key={item}
                    style={[
                      styles.difficultySegment,

                      item <= difficulty
                        ? {
                            backgroundColor:
                              difficulty <= 2
                                ? theme.success
                                : difficulty <= 3
                                  ? theme.primary
                                  : theme.error,
                          }
                        : {
                            backgroundColor: "transparent",
                            borderWidth: 1,
                            borderColor: theme.primary,
                          },
                    ]}
                  />
                ))}
              </View>
            </View>
          </View>
          <HeroHexagon hero={hero} />
        </View>
      </View>
    </View>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    hexOverlay: { position: "absolute", right: 10, top: 34 },
    heroImageHalf: { position: "absolute", left: 0, top: 0, bottom: 0, width: "62%" },
    splitGradient: { position: "absolute", left: "38%", top: 0, bottom: 0, width: "30%" },
    hexRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    hexSide: { flex: 1, gap: 10 },
    container: {
      marginBottom: 10,
    },

    heroImage: {
      height: 208,
      justifyContent: "flex-end",
      overflow: "hidden",
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    },

    topScrim: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: 2,
    },
    gradient: {
      ...StyleSheet.absoluteFillObject,
    },

    content: {
      marginHorizontal: 0,
      marginTop: -32,
      paddingHorizontal: 14,
      paddingTop: 9,
      paddingBottom: 7,
      backgroundColor: "transparent",
    },

    nameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 7,
    },

    tierBadge: {
      minWidth: 32,
      height: 30,
      paddingHorizontal: 8,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.control,
      borderColor: theme.primary,
      backgroundColor: theme.surfaceElevated,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: theme.shadowInk,
      shadowOpacity: 0.35,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 4,
    },

    tierText: {
      color: theme.primary,
      fontSize: 20,
      lineHeight: 22,
      includeFontPadding: false,
      textAlignVertical: "center",
      // الحرف بيقعد عالي جوه سطر النص (مفيش descender في الحروف الكابيتال)،
      // فبنزحه لتحت نص الفرق عشان حبره يبقى متوسّط بالظبط (٢٣ ديسمبر).
      transform: [{ translateY: 3.5 }],
      fontFamily: APP_FONT.bold,
    },

    heroInfo: {
      flex: 1,
      minWidth: 0,
    },

    heroName: {
      ...TYPOGRAPHY.h1,
      color: theme.textPrimary,
      fontSize: 23,
      lineHeight: 30,
      // الصف نفسه row-reverse (البادج على اليمين)، لكن النص من غير textAlign
      // كان بيقع على الشمال جوه مساحته، فالاسم كان بيبان في النص بدل ما يبقى
      // جنب بادج التيير على اليمين. بنحاذيه يمين زي الوصف تحته بالظبط.
      textAlign: "right",
      writingDirection: "rtl",
    },

    heroNameEn: {
      ...TYPOGRAPHY.caption,
      color: theme.textHighlight,
      writingDirection: "ltr",
    },

    heroTitle: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      marginTop: 0,
      // درجة أكبر من 12: اللقب كان صغير لدرجة إنه بيتقري غلط (حراس/خرائس).
      fontSize: 13,
      lineHeight: 19,
      // كان بلا textAlign فبيقع على الشمال (نص عربي في تطبيق RTL).
      textAlign: "right",
      writingDirection: "rtl",
    },

    roleContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginTop: 10,
      gap: SPACING.sm,
    },

    roleText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
    },

    separator: {
      color: theme.primary,
    },

    difficultySection: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 7,
      marginTop: 4,
      paddingHorizontal: 2,
      backgroundColor: "transparent",
    },

    difficultyHeading: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.xs,
    },

    difficultyValue: {
      ...TYPOGRAPHY.badge,
      color: theme.textHighlight,
      fontSize: 10,
    },

    headlineStats: {
      // النسب بتقع فوق صورة البطل نفسها، والصورة ممكن تبقى فاتحة جداً في
      // الوضع الفاتح. الخلفية دي بتضمن إن الرقم واللابل مقروءين فوق أي صورة.
      width: 108,
      gap: 6,
      paddingHorizontal: 8,
      paddingVertical: 6,
      borderRadius: RADIUS.sm,
      borderWidth: 1,
      borderColor: colorWithAlpha(theme.border, 0.55),
      backgroundColor: colorWithAlpha(theme.background, 0.72),
    },

    headlineStat: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: SPACING.xs,
      minHeight: 22,
      paddingHorizontal: 0,
      borderRadius: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
    },

    headlineStatLabel: {
      ...TYPOGRAPHY.badge,
      color: theme.textPrimary,
      fontSize: 11,
      lineHeight: 16,
      flexShrink: 1,
    },

    headlineStatValue: {
      ...TYPOGRAPHY.badge,
      color: theme.textHighlight,
      fontSize: 12,
      lineHeight: 16,
    },

    secondaryStat: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.xs,
      paddingHorizontal: 2,
      paddingVertical: 1,
      borderRadius: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
    },

    secondaryStatLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      fontSize: 11,
      lineHeight: 16,
      flexShrink: 1,
    },
    secondaryStatValue: {
      ...TYPOGRAPHY.caption,
      color: theme.textHighlight,
      fontSize: 11,
      lineHeight: 16,
    },

    difficultyLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      marginBottom: 0,
      fontSize: 12,
      lineHeight: 17,
    },

    difficultyBar: {
      flexDirection: "row-reverse",
      gap: 3,
      flex: 1,
      padding: 0,
      borderRadius: RADIUS.pill,
      backgroundColor: "transparent",
    },

    difficultySegment: {
      flex: 1,
      height: 6,
      borderRadius: RADIUS.pill,
    },

    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 7,
    },

    tag: {
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: CHIP.borderRadius,
      paddingHorizontal: CHIP.paddingHorizontal,
      paddingVertical: CHIP.paddingVertical,
    },

    tagText: {
      ...TYPOGRAPHY.chip,
      color: theme.textSecondary,
    },
  });
}
