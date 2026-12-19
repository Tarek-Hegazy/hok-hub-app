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
  goodAgainst: Equipment["good_against_heroes"];
  withBox?: boolean;
}

export default function EquipmentGoodAgainst({ goodAgainst, withBox = true }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  // القايمة بتتحسب جوه الـmemo من نفس المصدر، فمفيش اعتماد على قيمة بتتعاد كل رندر.
  const heroIds = useMemo(() => {
    const references =
      goodAgainst && typeof goodAgainst === "object"
        ? Object.values(goodAgainst).flatMap((value) => (Array.isArray(value) ? value : []))
        : [];
    return resolveEquipmentHeroIds(references, allHeroes);
  }, [goodAgainst, allHeroes]);

  if (!heroIds.length) return null;

  const content = (
    <>
      <SectionHead title="\u062c\u064a\u062f \u0636\u062f" />
      <EquipmentHeroRadialDiagram heroIds={heroIds} color={theme.error} icon="skull-outline" />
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
