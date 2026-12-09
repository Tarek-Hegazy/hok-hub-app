import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { Equipment } from "../../store/slices/equipmentSlice";
import { RootState } from "../../store/store";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { RADIUS, SPACING } from "../../theme/layout";
import HeroAvatar from "../heroes/HeroAvatar";
import { resolveEquipmentHeroIds } from "./heroMatchups";

interface Props {
  goodAgainst: Equipment["good_against_heroes"];
  withBox?: boolean;
}

export default function EquipmentGoodAgainst({ goodAgainst, withBox = true }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const references = goodAgainst && typeof goodAgainst === "object"
    ? Object.values(goodAgainst).flatMap((value) => Array.isArray(value) ? value : [])
    : [];
  const heroIds = useMemo(() => resolveEquipmentHeroIds(references, allHeroes), [goodAgainst, allHeroes]);

  if (!heroIds.length) return null;

  const content = (
    <View style={styles.content}>
      <View style={styles.headingRow}>
        <Text style={styles.heading}>جيد ضد</Text>
        <Ionicons name="skull-outline" color={theme.error} size={19} />
      </View>
      <View style={styles.heroesGrid}>
        {heroIds.map((heroId) => <HeroAvatar key={heroId} heroId={heroId} showName={false} borderColor={theme.error} />)}
      </View>
    </View>
  );

  return <View style={styles.container}>{withBox ? <View style={styles.box}>{content}</View> : content}</View>;
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  container: { marginVertical: SPACING.sm },
  box: { backgroundColor: theme.backgroundSecondary, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: theme.border, padding: SPACING.md },
  content: { gap: SPACING.sm },
  headingRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  heading: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight },
  heroesGrid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "flex-start", gap: 10 },
});
