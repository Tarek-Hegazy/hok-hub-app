import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import EquipmentAvatar from "../equipments/EquipmentAvatar";
import { useTheme } from "../../context/ThemeContext";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { resolveEquipmentHeroIds } from "./heroMatchups";
import EquipmentHeroRadialDiagram from "./EquipmentHeroRadialDiagram";
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface Props {
  counteredBy: Equipment["countered_by"];
  counterNotes?: Equipment["counter_notes"];
}

export default function EquipmentCounteredBy({ counteredBy, counterNotes }: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);

  if (!counteredBy) return null;

  const { items, heroes, effects, description } = counteredBy;
  const heroIds = resolveEquipmentHeroIds(
    heroes?.map((heroItem) => heroItem.name),
    allHeroes,
  );
  const hasAnyData =
    (items && items.length > 0) || heroIds.length > 0 || (effects && effects.length > 0);

  if (!hasAnyData) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.mainTitle}>المضادات (Counters)</Text>

      {description && description.ar && (
        <Text style={styles.mainDescription}>{decodeUnicodeEscapes(description.ar)}</Text>
      )}
      {counterNotes?.ar && (
        <View style={styles.notesBox}>
          <Text style={styles.notesTitle}>ملاحظات المواجهة</Text>

          <Text style={styles.notesText}>{decodeUnicodeEscapes(counterNotes.ar)}</Text>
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

      {heroIds.length > 0 && (
        <View style={styles.subSection}>
          <EquipmentHeroRadialDiagram
            heroIds={heroIds}
            label={"\u0645\u0636\u0627\u062f \u0645\u0646"}
            color={theme.error}
            icon="shield-outline"
          />
        </View>
      )}

      {effects && effects.length > 0 && (
        <View style={styles.subSection}>
          <Text style={styles.subSectionTitle}>التأثيرات المضادة ✨</Text>
          <View style={styles.listTags}>
            {effects.map((effect, index) => (
              <View key={`effect-${index}`} style={styles.effectChip}>
                <Text style={styles.effectText}>{decodeUnicodeEscapes(effect)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>["theme"], mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      marginHorizontal: SPACING.md,
      marginVertical: SPACING.xs,

      backgroundColor: theme.backgroundSecondary,

      borderRadius: RADIUS.lg,

      padding: SPACING.md,

      borderWidth: BORDER.hairline,
      borderColor: theme.border,

      ...getSchemeShadows(mode).card,
    },

    mainTitle: {
      ...TYPOGRAPHY.body,

      color: theme.textHighlight,

      textAlign: "right",
      writingDirection: "rtl",

      marginBottom: SPACING.sm,

      paddingBottom: SPACING.sm,

      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },

    mainDescription: {
      ...TYPOGRAPHY.body,

      color: theme.textSecondary,

      textAlign: "right",
      writingDirection: "rtl",

      marginBottom: SPACING.md,
    },

    subSection: {
      marginBottom: SPACING.xs,
    },

    subSectionTitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textHighlight,

      marginBottom: SPACING.sm,
      textAlign: "right",
      writingDirection: "rtl",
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

      borderWidth: BORDER.hairline,
      borderColor: theme.border,

      borderRadius: RADIUS.pill,

      paddingHorizontal: 10,
      paddingVertical: 5,

      margin: 4,
    },

    effectText: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    notesBox: {
      backgroundColor: theme.badgeBackground,

      borderWidth: BORDER.hairline,
      borderColor: theme.border,

      borderRadius: RADIUS.md,

      padding: SPACING.sm,

      marginBottom: SPACING.md,
    },

    notesTitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textHighlight,

      marginBottom: 4,
      textAlign: "right",
      writingDirection: "rtl",
    },

    notesText: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      lineHeight: 18,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
