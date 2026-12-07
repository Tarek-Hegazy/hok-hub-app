import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, Linking } from "react-native";

import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import CollapsibleSection from "../shared/CollapsibleSection";
import ImageWithFallback from "../shared/ImageWithFallback";
import { getHeroSkills, getSkillTagPresentation } from "./heroData";
import SkillDescriptionText from "./SkillDescriptionText";

interface Props {
  skills: Hero["skills"];
}

export default function HeroSkillsSection({ skills }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const normalizedSkills = getHeroSkills(skills);

  if (!normalizedSkills.length) {
    return null;
  }

  const safeIndex = Math.min(selectedIndex, normalizedSkills.length - 1);
  const selectedSkill = normalizedSkills[safeIndex];

  const getSkillLabel = (index: number) => {
    if (index === 0) return "كامنة";

    if (index === normalizedSkills.length - 1) {
      return "قصوى";
    }

    return String(index);
  };

  return (
    <CollapsibleSection title="المهارات">
      <View style={styles.container}>
        {/* Skills Tabs */}

        <View style={styles.tabsContainer}>
          {normalizedSkills.map((skill, index) => {
            const active = safeIndex === index;

            return (
              <TouchableOpacity
                key={`${skill.id}-${index}`}
                activeOpacity={0.9}
                style={[styles.skillTab, active && styles.skillTabActive]}
                onPress={() => setSelectedIndex(index)}
              >
                <ImageWithFallback
                  uri={skill.image_url || undefined}
                  // style={styles.skillTabImage}
                  style={[
                    styles.skillTabImage,
                    active && styles.skillBadgeActive,
                  ]}
                  contentFit="cover"
                />

                <View
                  style={[styles.skillBadge, active && styles.skillBadgeActive]}
                >
                  <Text
                    style={[
                      styles.skillBadgeText,
                      active && styles.skillBadgeTextActive,
                    ]}
                  >
                    {getSkillLabel(index)}
                  </Text>
                </View>

                {/* <Text
                  numberOfLines={1}
                  style={[
                    styles.skillTabName,
                    active && styles.skillTabNameActive,
                  ]}
                >
                  {skill.name?.ar}
                </Text> */}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.separator} />

        {/* Selected Skill */}

        <View style={styles.skillDetails}>
          {/* <ImageWithFallback
            uri={selectedSkill.image_url}
            style={styles.mainSkillImage}
            contentFit="cover"
          /> */}

          <Text style={styles.skillName}>{selectedSkill.name?.ar}</Text>

          {!!selectedSkill.tags?.length && (
            <View style={styles.tagsContainer}>
              {selectedSkill.tags.map((tag, index) => {
                const presentation = getSkillTagPresentation(tag, theme.textPrimary, theme.badgeBackground);
                if (!presentation.label) return null;
                return (
                  <View key={`${presentation.label}-${index}`} style={[styles.tag, { backgroundColor: presentation.backgroundColor }]}>
                    <Text style={[styles.tagText, { color: presentation.textColor }]}>{presentation.label}</Text>
                  </View>
                );
              })}
            </View>
          )}

          <SkillDescriptionText description={selectedSkill.description} style={styles.skillDescription} />
          {(selectedSkill.isPassive || selectedSkill.isUlt || selectedSkill.skillType) && (
            <Text style={styles.skillDescription}>
              {selectedSkill.isPassive ? "Passive" : selectedSkill.isUlt ? "Ultimate" : selectedSkill.skillType}
              {selectedSkill.cooldown || selectedSkill.skillCd ? ` • CD ${selectedSkill.cooldown || selectedSkill.skillCd}` : ""}
            </Text>
          )}
          {(selectedSkill.skillVideo || selectedSkill.defaultSkillVideo) && (
            <TouchableOpacity
              onPress={() => {
                const video = selectedSkill.skillVideo || selectedSkill.defaultSkillVideo || "";
                const url = /^https?:\/\//i.test(video) ? video : `https://www.youtube.com/watch?v=${video}`;
                void Linking.openURL(url);
              }}
            >
              <Text style={styles.skillDescription}>Play skill video</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </CollapsibleSection>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.surface,

      // borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 16,

      paddingHorizontal: 5,
      // paddingVertical: 8,
    },

    tabsContainer: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      gap: 8,
    },

    skillTab: {
      flex: 1,
      alignItems: "center",
      opacity: 0.65,
    },

    skillTabActive: {
      opacity: 1,
      transform: [{ scale: 1.05 }],
    },

    skillTabImage: {
      width: 52,
      height: 52,
      borderRadius: 26,
      borderWidth: 1,
      borderColor: theme.border,
    },

    skillBadge: {
      marginTop: 4,

      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,

      paddingHorizontal: 6,
      paddingVertical: 2,
    },

    skillBadgeActive: {
      backgroundColor: theme.badgeBackground,
      borderColor: theme.primary,
    },

    skillBadgeText: {
      ...TYPOGRAPHY.badge,
      color: theme.textSecondary,
    },

    skillBadgeTextActive: {
      color: theme.textPrimary,
    },

    skillTabName: {
      ...TYPOGRAPHY.badge,

      marginTop: 4,

      color: theme.textSecondary,

      textAlign: "center",
    },

    skillTabNameActive: {
      color: theme.textPrimary,
    },

    separator: {
      height: 1,

      backgroundColor: theme.separator,

      marginVertical: 14,
    },

    skillDetails: {
      alignItems: "flex-start",
    },

    mainSkillImage: {
      width: 72,
      height: 72,

      borderWidth: 1,
      borderColor: theme.border,
    },

    skillName: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textHighlight,

      marginTop: 10,
    },

    tagsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "center",

      gap: 6,

      marginTop: 8,
      marginBottom: 10,
    },

    tag: {
      backgroundColor: theme.badgeBackground,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,

      paddingHorizontal: 8,
      paddingVertical: 4,
    },

    tagText: {
      ...TYPOGRAPHY.badge,
      color: theme.textPrimary,
    },

    skillDescription: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      // textAlign: "",
    },
  });
