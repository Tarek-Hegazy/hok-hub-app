import React, { useMemo } from "react";
import { View, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import { Equipment } from "../../store/slices/equipmentSlice";
import { RootState } from "../../store/store";
import { useTheme } from "../../context/ThemeContext";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import EquipmentHeroRadialDiagram from "./EquipmentHeroRadialDiagram";
import SectionHead from "../shared/SectionHead";
import { resolveEquipmentHeroIds } from "./heroMatchups";

interface Props {
  suitableFor: Equipment["suitable_for_heroes"];
  withBox?: boolean;
}

export default function EquipmentSuitableFor({ suitableFor, withBox = true }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  // القايمة بتتحسب جوه الـmemo من نفس المصدر، فمفيش اعتماد على قيمة بتتعاد كل رندر.
  const heroIds = useMemo(() => {
    const references =
      suitableFor && typeof suitableFor === "object"
        ? Object.values(suitableFor).flatMap((value) => (Array.isArray(value) ? value : []))
        : [];
    return resolveEquipmentHeroIds(references, allHeroes);
  }, [suitableFor, allHeroes]);

  if (!heroIds.length) return null;

  const content = (
    <>
      <SectionHead title="\u0645\u0646\u0627\u0633\u0628\u0629 \u0644\u0640" />
      <EquipmentHeroRadialDiagram
        heroIds={heroIds}
        color={theme.primary}
        icon="thumbs-up-outline"
      />
    </>
  );

  return (
    <View style={styles.container}>
      {withBox ? <View style={styles.box}>{content}</View> : content}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>["theme"]) =>
  StyleSheet.create({
    container: { marginTop: SPACING.xs, marginBottom: SPACING.xs },
    box: {
      backgroundColor: theme.backgroundSecondary,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      padding: SPACING.md,
    },
  });
