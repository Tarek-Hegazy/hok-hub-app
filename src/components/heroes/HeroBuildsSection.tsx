import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import CollapsibleSection from "../shared/CollapsibleSection";
import EquipmentAvatar from "../equipments/EquipmentAvatar";

import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

import { useSelector } from "react-redux";
import { RootState } from "../../store/store";

import { Hero, HeroBuild } from "../../store/slices/heroesSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { getHeroBuilds, localizedText } from "./heroData";

interface Props {
  builds: Hero["builds"];
  recommendedArcana?: Hero["recommended_arcana"];
  onOpenAIModal?: () => void;
}

export default function HeroBuildsSection({ builds, recommendedArcana, onOpenAIModal }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [selectedBuildIndex, setSelectedBuildIndex] = useState(0);

  const allArcana = useSelector((state: RootState) => state.talents.data);
  const allSpells = useSelector((state: RootState) => state.spells.data);
  const arcanaRows = [
    ...(recommendedArcana?.red || []),
    ...(recommendedArcana?.blue || []),
    ...(recommendedArcana?.green || []),
  ];
  const normalizedBuilds = getHeroBuilds(builds);
  if (!normalizedBuilds.length) return null;

  const selectedBuild: HeroBuild = normalizedBuilds[Math.min(selectedBuildIndex, normalizedBuilds.length - 1)];

  const spell = allSpells.find((s) => String(s.id) === String(selectedBuild.spellId));

  return (
    <CollapsibleSection title="بناء المعدات">
      {/* Build Tabs */}
      {normalizedBuilds.length > 1 && (
        <View style={styles.tabsContainer}>
          {normalizedBuilds.map((build, index) => {
            const isActive = Math.min(selectedBuildIndex, normalizedBuilds.length - 1) === index;

            return (
              <TouchableOpacity
                key={index}
                activeOpacity={0.8}
                onPress={() => setSelectedBuildIndex(index)}
                style={[styles.tabChip, isActive && styles.tabChipActive]}
              >
                <Text
                  style={[styles.tabText, isActive && styles.tabTextActive]}
                >
                  {localizedText(build.name)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {/* Selected Build */}
      <View style={styles.buildContainer}>
        <View style={styles.itemsContainer}>
          {selectedBuild.itemIds?.map((itemId, index) => (
            <React.Fragment key={itemId}>
              <View style={styles.itemWrapper}>
                <EquipmentAvatar itemId={itemId} />
              </View>

              {index < (selectedBuild.itemIds?.length || 0) - 1 && (
                <Ionicons
                  name="chevron-forward-outline"
                  size={18}
                  color={theme.primary}
                  style={{ marginBottom: 10 }}
                />
              )}
            </React.Fragment>
          ))}
        </View>

        {!!(selectedBuild.arcanas?.length || arcanaRows.length) && (
          <View style={styles.arcanaContainer}>
            <Text style={styles.sectionLabel}>الأركانا</Text>

            <View style={styles.arcanaList}>
              {(selectedBuild.arcanas?.length ? selectedBuild.arcanas : arcanaRows.map((arcanaId) => ({ arcanaId: String(arcanaId), count: 1 }))).map((arcana) => {
                const talent = allArcana.find((a) => String(a.id) === String(arcana.arcanaId));

                if (!talent) return null;

                return (
                  <View key={arcana.arcanaId} style={styles.arcanaCard}>
                    <ImageWithFallback
                      uri={talent.icon_url}
                      style={styles.arcanaIcon}
                    />

                    <Text style={styles.arcanaCount}>×{arcana.count}</Text>

                    <Text style={styles.arcanaName} numberOfLines={1}>
                      {talent.name?.ar}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {spell && (
          <View style={styles.spellContainer}>
            <Text style={styles.sectionLabel}>التعويذة</Text>
            <View style={styles.spellCard}>
              <ImageWithFallback
                uri={spell.image_url}
                style={styles.spellIcon}
              />

              <Text style={styles.spellText}>{spell.name?.ar}</Text>
            </View>
          </View>
        )}

        {/* Optional Description */}

        {localizedText(selectedBuild.description) && (
          <Text style={styles.buildDescription}>{localizedText(selectedBuild.description)}</Text>
        )}
      </View>
      {/* زر الذكاء الاصطناعي */}
      <TouchableOpacity
        style={styles.aiButton}
        activeOpacity={0.8}
        onPress={onOpenAIModal}
      >
        <Ionicons name="sparkles-outline" size={20} color={theme.accent} />
        <Text style={styles.aiButtonText}>اقترح لي بيلد بالذكاء الاصطناعي</Text>
      </TouchableOpacity>
    </CollapsibleSection>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    tabsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",

      gap: 8,

      // marginBottom: 14,
    },

    tabChip: {
      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },

    tabChipActive: {
      backgroundColor: theme.badgeBackground,
      borderColor: theme.primary,
    },

    tabText: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,
    },

    tabTextActive: {
      color: theme.textPrimary,
    },

    buildContainer: {
      gap: 12,
    },

    itemsContainer: {
      flexDirection: "row-reverse",

      // marginTop: -18,

      flexWrap: "wrap",

      alignItems: "center",

      justifyContent: "center",

      // gap: 8,
    },
    itemWrapper: {
      alignItems: "center",
    },

    buildDescription: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,
    },
    aiButton: {
      display: "none",
      flexDirection: "row-reverse",

      alignItems: "center",

      justifyContent: "center",

      gap: 8,

      marginTop: 16,

      paddingVertical: 10,

      backgroundColor: theme.contentOverlay,

      borderWidth: 1,

      borderColor: theme.accent,
    },

    aiButtonText: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.accent,
    },
    sectionLabel: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textHighlight,

      // textAlign: "right",
    },

    arcanaContainer: {
      gap: 8,
    },

    arcanaList: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      flexWrap: "wrap",

      // gap: 4,
    },

    arcanaCard: {
      width: 58,

      alignItems: "center",
    },

    arcanaIcon: {
      width: 40,
      height: 40,

      borderRadius: 20,
    },

    arcanaCount: {
      ...TYPOGRAPHY.chip,

      color: theme.accent,

      marginTop: 2,
    },

    arcanaName: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,

      textAlign: "center",

      marginTop: 2,
    },

    spellContainer: {
      gap: 4,
    },

    spellCard: {
      alignItems: "center",
    },

    spellIcon: {
      width: 40,
      height: 40,

      borderRadius: 20,

      borderWidth: 2,

      borderColor: "#EAB308",
    },

    spellText: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,

      marginTop: 4,
    },
  });
}
