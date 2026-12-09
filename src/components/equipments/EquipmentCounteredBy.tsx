import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import HeroAvatar from "../heroes/HeroAvatar";
import EquipmentAvatar from "../equipments/EquipmentAvatar";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { RADIUS, SPACING } from "../../theme/layout";
import { SHADOWS } from "../../theme/shadows";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { resolveEquipmentHero } from "./heroMatchups";

interface Props {
  counteredBy: Equipment["countered_by"];
  counterNotes?: Equipment["counter_notes"];
}

export default function EquipmentCounteredBy({
  counteredBy,
  counterNotes,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);

  if (!counteredBy) return null;

  const { items, heroes, effects, description } = counteredBy;
  const hasAnyData =
    (items && items.length > 0) ||
    (heroes && heroes.length > 0) ||
    (effects && effects.length > 0);

  if (!hasAnyData) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.mainTitle}>المضادات (Counters)</Text>

      {description && description.ar && (
        <Text style={styles.mainDescription}>{description.ar}</Text>
      )}
      {counterNotes?.ar && (
        <View style={styles.notesBox}>
          <Text style={styles.notesTitle}>ملاحظات المواجهة</Text>

          <Text style={styles.notesText}>{counterNotes.ar}</Text>
        </View>
      )}

      {items && items.length > 0 && (
        <View style={styles.subSection}>
          <Text style={styles.subSectionTitle}>المعدات المضادة 🛡️</Text>
          <View style={styles.listContainer}>
            {items.map((itemId, index) => (
              <EquipmentAvatar key={`item-${index}`} itemId={itemId} />
            ))}
          </View>
        </View>
      )}

      {heroes && heroes.length > 0 && (
        <View style={styles.subSection}>
          <Text style={styles.subSectionTitle}>الأبطال المضادون ⚔️</Text>
          <View style={styles.listContainer}>
            {heroes.flatMap((heroItem, index) => {
              const hero = resolveEquipmentHero(heroItem.name, allHeroes);
              return hero ? [<HeroAvatar key={hero.id || index} heroId={String(hero.id)} showName={false} />] : [];
            })}
          </View>
        </View>
      )}

      {effects && effects.length > 0 && (
        <View style={styles.subSection}>
          <Text style={styles.subSectionTitle}>التأثيرات المضادة ✨</Text>
          <View style={styles.listTags}>
            {effects.map((effect, index) => (
              <View key={`effect-${index}`} style={styles.effectChip}>
                <Text style={styles.effectText}>{effect}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginHorizontal: SPACING.md,
      marginVertical: SPACING.md,

      backgroundColor: theme.backgroundSecondary,

      borderRadius: RADIUS.lg,

      padding: SPACING.md,

      borderWidth: 1,
      borderColor: theme.border,

      ...SHADOWS.card,
    },

    mainTitle: {
      ...TYPOGRAPHY.body,

      color: theme.textHighlight,

      // textAlign: "right",

      marginBottom: SPACING.sm,

      paddingBottom: SPACING.sm,

      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },

    mainDescription: {
      ...TYPOGRAPHY.body,

      color: theme.textSecondary,

      // textAlign: "right",

      marginBottom: SPACING.md,
    },

    subSection: {
      marginBottom: SPACING.md,
    },

    subSectionTitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textHighlight,

      marginBottom: SPACING.sm,
    },

    listContainer: {
      flexDirection: "row-reverse",

      gap: 8,

      flexWrap: "wrap",

      alignItems: "center",
    },
    listTags: {
      flexDirection: "row-reverse",

      flexWrap: "wrap",

      alignItems: "center",
    },

    effectChip: {
      backgroundColor: theme.badgeBackground,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: 999,

      paddingHorizontal: 10,
      paddingVertical: 5,

      margin: 4,
    },

    effectText: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,
    },
    notesBox: {
      backgroundColor: theme.badgeBackground,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: RADIUS.md,

      padding: SPACING.sm,

      marginBottom: SPACING.md,
    },

    notesTitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textHighlight,

      marginBottom: 4,
    },

    notesText: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      lineHeight: 18,
    },
  });
