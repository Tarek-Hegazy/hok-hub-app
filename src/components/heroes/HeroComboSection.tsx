import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Hero, HeroSkill, ComboStep as ComboStepType } from "../../store/slices/heroesSlice";

import CollapsibleSection from "../shared/CollapsibleSection";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { decodeUnicodeEscapes, getHeroCombos, getHeroSkills, localizedText } from "./heroData";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  hero: Hero;
}

function cleanComboTitle(value: string): string {
  return (
    decodeUnicodeEscapes(value)
      .replace(/<[^>]*>/g, "")
      // eslint-disable-next-line no-control-regex -- بنشيل محارف التحكم من نص السكل (تنضيف مقصود).
      .replace(/[\u0000-\u001f]/g, " ")
      .trim()
  );
}

const getSkillTag = (skill: HeroSkill, index: number): string => {
  const skillId = skill.id || String(skill.skillId || "");
  if (skill.isPassive || skillId.includes("_passive")) return "\u0643\u0627\u0645\u0646\u0629";
  if (skill.isUlt || skillId.includes("_ult"))
    return "\u0645\u0647\u0627\u0631\u0629 \u0642\u0635\u0648\u0649";
  const skillIndex = skill.skillIndex || Number(skillId.match(/_s(\d+)/)?.[1]);
  if (skillIndex) return `\u0645\u0647\u0627\u0631\u0629 ${skillIndex}`;
  return (
    decodeUnicodeEscapes(skill.name?.ar) ||
    decodeUnicodeEscapes(skill.name?.en) ||
    `مهارة ${index + 1}`
  );
};

function ComboStep({
  step,
  heroSkills,
  styles,
}: {
  step: ComboStepType;
  heroSkills: HeroSkill[];
  styles: ReturnType<typeof createStyles>;
}) {
  if (step.type === "basic_attack") {
    return (
      <View style={styles.comboStepContainer}>
        <View style={styles.basicAttackContainer}>
          <Text style={styles.basicAttackText}>BA</Text>
        </View>
        <Text style={styles.skillTag}>ضربة أساسية</Text>
      </View>
    );
  }

  if (step.type === "skill" && step.skillId) {
    const skill = heroSkills.find(
      (s) => String(s.id) === String(step.skillId) || String(s.skillId) === String(step.skillId),
    );

    if (!skill) return null;

    const tag = getSkillTag(skill, heroSkills.indexOf(skill));

    return (
      <View style={styles.comboStepContainer}>
        <ImageWithFallback uri={skill.image_url} style={styles.comboStepImage} />

        {tag && (
          <View style={styles.skillTagContainer}>
            <Text style={styles.skillTag}>
              {decodeUnicodeEscapes(tag, `مهارة ${heroSkills.indexOf(skill) + 1}`)}
            </Text>
          </View>
        )}
      </View>
    );
  }

  return null;
}

export default function HeroComboSection({ hero }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const [selectedCombo, setSelectedCombo] = useState(0);

  const combos = getHeroCombos(hero.combo);
  const skills = getHeroSkills(hero.skills);
  if (!combos.length) {
    return null;
  }

  const safeComboIndex = Math.min(selectedCombo, combos.length - 1);
  const combo = combos[safeComboIndex];

  return (
    <CollapsibleSection title="كومبو المهارات" defaultExpanded>
      <View style={styles.container}>
        {/* Tabs */}

        <View style={styles.tabsContainer}>
          {combos.map((item, index) => {
            const active = safeComboIndex === index;

            return (
              <TouchableOpacity
                key={index}
                activeOpacity={0.9}
                style={[styles.comboTab, active && styles.comboTabActive]}
                onPress={() => setSelectedCombo(index)}
              >
                <Text style={[styles.comboTabText, active && styles.comboTabTextActive]}>
                  {cleanComboTitle(localizedText(item.name, `تركيبة ${index + 1}`))}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.separator} />

        {/* Selected Combo */}

        <View style={styles.comboContent}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.stepsScroll}
            contentContainerStyle={styles.stepsContainer}
          >
            {(combo.steps || []).map((step, index) => (
              <React.Fragment key={index}>
                <ComboStep step={step} heroSkills={skills} styles={styles} />

                {index < (combo.steps || []).length - 1 && (
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={theme.primary}
                    style={styles.arrow}
                  />
                )}
              </React.Fragment>
            ))}
          </ScrollView>
        </View>
      </View>
    </CollapsibleSection>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    container: {
      padding: 10,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
    },

    tabsContainer: {
      flexDirection: "row-reverse",
      gap: 8,
    },

    comboTab: {
      flex: 1,
      minHeight: 40,
      paddingHorizontal: 8,
      paddingVertical: 9,

      alignItems: "center",

      backgroundColor: theme.surface,

      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.md,
      borderColor: theme.border,
    },

    comboTabActive: {
      backgroundColor: theme.badgeBackground,

      borderColor: theme.primary,
      elevation: 2,
      shadowColor: theme.primary,
      shadowOpacity: 0.14,
      shadowRadius: 5,
    },

    comboTabText: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,
    },

    comboTabTextActive: {
      color: theme.textPrimary,
    },

    separator: {
      height: 1,

      // backgroundColor: theme.separator,

      marginVertical: 5,
    },

    comboContent: {
      alignItems: "center",
      width: "100%",
      padding: 10,
      marginTop: 3,
      borderRadius: RADIUS.tile,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },

    stepsContainer: {
      // row (مش row-reverse): السهم بين الخطوات شيفرون لقدام (→)، فالتتابع
      // لازم يقرأ من الشمال لليمين — مهارة ١ على الشمال. الشيبس فوق (اختيار
      // التركيبة) زي ما هي، لأنها منتقي مش تتابع.
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      flexWrap: "nowrap",
      gap: 5,
      flexGrow: 1,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    stepsScroll: {
      width: "100%",
    },
    comboStepContainer: {
      alignItems: "center",
      width: 52,
      paddingVertical: 2,
      backgroundColor: "transparent",
    },

    comboStepImage: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.focus,
      borderColor: theme.primary,
    },

    skillTagContainer: {
      marginTop: 4,
    },

    skillTag: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,
      textAlign: "center",
      maxWidth: 64,
    },

    basicAttackContainer: {
      width: 40,
      height: 40,

      justifyContent: "center",
      alignItems: "center",

      backgroundColor: theme.badgeBackground,

      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      borderRadius: RADIUS.xl,
      shadowColor: theme.primary,
      shadowOpacity: 0.14,
      shadowRadius: 5,
      elevation: 2,
    },

    basicAttackText: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,
    },

    arrow: {
      marginHorizontal: 2,
      marginBottom: 20,
    },
  });
}
