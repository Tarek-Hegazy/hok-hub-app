import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../../theme/theme";
import { HeroSkill } from "../../store/slices/heroesSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { getHeroSkills, getSkillTagPresentation } from "./heroData";
import SkillDescriptionText from "./SkillDescriptionText";

interface Props {
  skill: HeroSkill;
}

const getSkillTypeFromId = (id: string | null): string | null => {
  if (!id) return null;
  if (id.includes("_passive")) return "Passive";
  if (id.includes("_s1")) return "Skill 1";
  if (id.includes("_s2")) return "Skill 2";
  if (id.includes("_s3")) return "Skill 3";
  if (id.includes("_morph")) return "Morph";
  if (id.includes("_ult")) return "Ultimate";
  return null;
};

export default function SkillCard({ skill }: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme]);
  const normalizedSkill = getHeroSkills([skill])[0] || skill;
  const skillType = getSkillTypeFromId(normalizedSkill.id || null);

  return (
    <View style={styles.container}>
      <View style={styles.imageContainer}>
        <ImageWithFallback uri={normalizedSkill.image_url} style={styles.skillImage} />
        {skillType && (
          <View style={styles.skillTypeTag}>
            <Text style={styles.skillTypeText}>{skillType}</Text>
          </View>
        )}
      </View>

      <View style={styles.skillDetails}>
        <View style={styles.skillHeader}>
          <View style={styles.skillNameContainer}>
            <Text style={styles.skillName}>{normalizedSkill.name?.ar}</Text>
            <Text style={styles.skillNameEn}>{normalizedSkill.name?.en}</Text>
          </View>
        </View>

        <SkillDescriptionText description={normalizedSkill.description} style={styles.skillDescription} />

        {normalizedSkill.tags && normalizedSkill.tags.length > 0 && (
          <View
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={styles.tagsContainer}>
              {normalizedSkill.tags.map((tag, index) => {
                const presentation = getSkillTagPresentation(tag, theme.textPrimary, theme.badgeBackground);
                if (!presentation.label) return null;
                return (
                  <View key={`${presentation.label}-${index}`} style={[styles.tag, { backgroundColor: presentation.backgroundColor }]}>
                    <Text style={[styles.tagText, { color: presentation.textColor }]}>{presentation.label}</Text>
                  </View>
                );
              })}
            </View>
            <View>
              {/* --- تم إضافة عرض الـ Cooldown هنا --- */}
              {skill.cooldown && (
                <View style={styles.cooldownContainer}>
                  <Text style={styles.cooldownLabel}>CD: </Text>
                  <Text style={styles.cooldownValue}>{skill.cooldown}</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function createStyles(theme: ThemeColors, mode: "light" | "dark") {
  return StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      backgroundColor: "transparent",
      // backgroundColor:
      //   mode === "dark" ? "rgba(22, 29, 48, 0.5)" : "rgba(255, 255, 255, 0.7)",
      borderRadius: 4,
      padding: 15,
      marginBottom: 15,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: "flex-start", // <-- محاذاة العناصر للأعلى
    },
    imageContainer: {
      alignItems: "center",
      marginRight: 15,
    },
    skillImage: {
      width: 60,
      height: 60,
      borderRadius: 30, // <-- تم تعديل الـ radius ليكون مربعًا بحواف دائرية
      borderWidth: 2,
      borderColor: theme.primary,
    },
    skillDetails: {
      flex: 1,
      justifyContent: "flex-start",
    },
    skillHeader: {
      // <-- Style جديد لتنظيم الاسم والـ CD
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 4,
    },
    skillNameContainer: {
      // <-- حاوية جديدة للأسماء فقط
      flex: 1,
    },
    skillName: {
      ...TYPOGRAPHY.bigCaption,
      fontFamily: "Cairo-Bold", // <-- خط أعرض للاسم
      color: theme.textHighlight,
      writingDirection: "rtl",
    },
    skillNameEn: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      writingDirection: "ltr",
    },
    skillDescription: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      writingDirection: "rtl",
      marginVertical: 5,
    },
    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      marginTop: 8, // مسافة فوق التاجات
    },
    tag: {
      backgroundColor: theme.background,
      borderRadius: 0,
      paddingHorizontal: 3,
      paddingVertical: 2,
      marginLeft: 5,
      marginBottom: 5,
      borderColor: theme.border,
      borderWidth: 1,
    },
    tagText: {
      ...TYPOGRAPHY.caption,
      fontSize: 12,
      color: theme.textSecondary,
    },
    cooldownContainer: {
      flexDirection: "row-reverse",
      backgroundColor: theme.background, // خلفية مميزة
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 0,
      marginTop: 2,
      marginLeft: 10,
      borderColor: theme.border,
      borderWidth: 1,
    },
    cooldownLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.primary,
      fontFamily: "Cairo-Bold",
    },
    cooldownValue: {
      ...TYPOGRAPHY.caption,
      color: theme.accent,
      fontFamily: "Cairo-Bold",
    },
    skillTypeTag: {
      // تم تعديل الـ position ليظهر تحت الصورة مباشرة
      marginTop: 10, // <-- يرفع التاج ليدخل في الصورة قليلًا
      zIndex: 1, // <-- يضمن أن التاج فوق أي حاجة تانية
      backgroundColor: theme.primary,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
      elevation: 5,
    },
    skillTypeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: "Cairo-Bold",
      color: theme.background,
      fontSize: 10,
    },
  });
}
