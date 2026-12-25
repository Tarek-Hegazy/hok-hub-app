import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
} from "react-native";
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
  if (skill.isUlt || skillId.includes("_ult")) return "\u0642\u0635\u0648\u0649";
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
  stepWidth,
  iconSize,
}: {
  step: ComboStepType;
  heroSkills: HeroSkill[];
  styles: ReturnType<typeof createStyles>;
  stepWidth: number;
  iconSize: number;
}) {
  if (step.type === "basic_attack") {
    return (
      <View style={[styles.comboStepContainer, { width: stepWidth }]}>
        <View
          style={[
            styles.basicAttackContainer,
            { width: iconSize, height: iconSize, borderRadius: iconSize / 2 },
          ]}
        >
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
      <View style={[styles.comboStepContainer, { width: stepWidth }]}>
        <ImageWithFallback
          uri={skill.image_url}
          style={[
            styles.comboStepImage,
            { width: iconSize, height: iconSize, borderRadius: iconSize / 2 },
          ]}
        />

        {tag && (
          <View style={styles.skillTagContainer}>
            <Text style={[styles.skillTag, { maxWidth: stepWidth }]}>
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
  // عرض صف الكومبو: بنحسبه من عرض الشاشة ناقص حشو الكارت والصندوق الداخلي
  // (١٠+١٠ حول الكارت + ١+١ حدود + ١٠+١٠ حشو الكارت + ٦+٦ حشو الصندوق +
  // ٢+٢ حشو الصف = ٥٨). على الشاشات الضيقة الخانة والأيقونة بيصغروا عشان
  // آخر أيقونة ماتتقطعش عند حرف الكارت.
  const { width: windowWidth } = useWindowDimensions();
  const rowWidth = Math.max(0, windowWidth - 58);

  const combos = getHeroCombos(hero.combo);
  const skills = getHeroSkills(hero.skills);
  if (!combos.length) {
    return null;
  }

  const safeComboIndex = Math.min(selectedCombo, combos.length - 1);
  const combo = combos[safeComboIndex];
  const stepCount = (combo.steps || []).length;
  const arrowCount = Math.max(0, stepCount - 1);
  const ARROW_SLOT = 16; // ١٤ للسهم + ٢ مسافة
  // بنسيب ١٦ هامش أمان (٨ من كل ناحية) + ٨ مسافات (٢ بين كل عنصرين) عشان
  // الصف ما يلزقش في حرف الكارت ولا يبان مقطوع.
  const available = rowWidth > 0 ? rowWidth - 16 - (stepCount * 2 - 1) * 2 : 0;
  const stepWidth =
    available > 0 && stepCount > 0
      ? Math.max(30, Math.min(44, Math.floor((available - arrowCount * ARROW_SLOT) / stepCount)))
      : 44;
  const iconSize = Math.max(26, Math.min(40, stepWidth - 4));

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
                <ComboStep
                  step={step}
                  heroSkills={skills}
                  styles={styles}
                  stepWidth={stepWidth}
                  iconSize={iconSize}
                />

                {index < (combo.steps || []).length - 1 && (
                  <Ionicons
                    name="chevron-forward"
                    size={14}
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

      // stretch عشان النص ياخد عرض التاب كله ويتحاذى يمين (عربي) بدل ما يبدأ
      // من الشمال في التاب التاني.
      alignItems: "stretch",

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
      textAlign: "right",
      writingDirection: "rtl",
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
      padding: 6,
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
      // المسافة بين الأيقونة والسهم بقت ٢ (كانت ٥ + حشو الخانة + هامش السهم).
      gap: 2,
      flexGrow: 1,
      paddingHorizontal: 2,
      paddingVertical: 2,
    },
    stepsScroll: {
      width: "100%",
    },
    comboStepContainer: {
      alignItems: "center",
      // ٤٤ = الأيقونة ٤٠ + ٢ من كل ناحية، عشان الأيقونة تبقى لازقة في السهم.
      width: 44,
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
      maxWidth: 44,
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
      marginHorizontal: 0,
      marginBottom: 20,
    },
  });
}
