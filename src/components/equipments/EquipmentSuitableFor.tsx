import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import Svg, { Line } from "react-native-svg";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { RootState } from "../../store/store";
import HeroAvatar from "../heroes/HeroAvatar";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { SHADOWS } from "../../theme/shadows";
import { RADIUS, SPACING } from "../../theme/layout";
import { Ionicons } from "@expo/vector-icons";
import { getRoleLabels } from "../heroes/heroData";

const ROLE_ORDER = [
  "Marksman",
  "Mage",
  "Assassin",
  "Fighter",
  "Tank",
  "Support",
  "Default",
];

interface Props {
  suitableFor: Equipment["suitable_for_heroes"];
  withBox?: boolean;
}

export default function EquipmentSuitableFor({
  suitableFor,
  withBox = true,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const allHeroes = useSelector((state: RootState) => state.heroes.data);

  if (
    !suitableFor ||
    typeof suitableFor !== "object" ||
    Object.keys(suitableFor).length === 0
  ) {
    return null;
  }
  const heroesToDisplay = useMemo(() => {
    const allHeroIds = [
      ...new Set(
        Object.values(suitableFor)
          .flat()
          .filter(
            (heroId): heroId is string =>
              typeof heroId === "string" && heroId.length > 0,
          ),
      ),
    ];

    const heroesWithRoles = allHeroIds.map(
      (heroId): { id: string; role: string } => {
        const heroData = allHeroes.find((h) => h.id === heroId);
        if (heroData) {
          return { id: heroId, role: getRoleLabels(heroData.role)[0]?.en || "Default" };
        }
        return { id: heroId, role: "Default" };
      },
    );

    return heroesWithRoles.sort((a, b) => {
      return ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role);
    });
  }, [suitableFor, allHeroes]);

  const AVATAR_SIZE = 70;

  const containerSize = 320;

  const center = containerSize / 2;

  const radius = 120;

  const positions = heroesToDisplay.map((_, index) => {
    const angle = (index / heroesToDisplay.length) * 2 * Math.PI - Math.PI / 2;
    return {
      x: center + radius * Math.cos(angle),
      y: center + radius * Math.sin(angle),
    };
  });

  const content = (
    <View
      style={[
        styles.svgContainer,
        { width: containerSize, height: containerSize },
      ]}
    >
      <Svg height={containerSize} width={containerSize}>
        {positions.map((pos, index) => (
          <Line
            key={heroesToDisplay[index].id}
            x1={center}
            y1={center}
            x2={pos.x}
            y2={pos.y}
            stroke={theme.border}
            strokeWidth="1.5"
          />
        ))}
      </Svg>

      {heroesToDisplay.map((hero, index) => (
        <View
          key={hero.id}
          style={{
            position: "absolute",

            width: AVATAR_SIZE,
            height: AVATAR_SIZE,

            left: positions[index].x - AVATAR_SIZE / 2,
            top: positions[index].y - AVATAR_SIZE / 2,

            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <HeroAvatar heroId={hero.id} showName={false} />
        </View>
      ))}

      <View style={styles.centerTitleContainer}>
        <Text style={styles.centerTitle}>مناسب لـ</Text>
        <Ionicons name="thumbs-up-outline" color={theme.accent} size={20} />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {withBox ? <View style={styles.boxWrapper}>{content}</View> : content}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      marginVertical: SPACING.md,
    },

    boxWrapper: {
      backgroundColor: theme.backgroundSecondary,

      borderRadius: RADIUS.lg,

      borderWidth: 1,
      borderColor: theme.border,

      padding: SPACING.sm,

      ...SHADOWS.card,
    },

    svgContainer: {
      justifyContent: "center",
      alignItems: "center",
    },

    centerTitleContainer: {
      position: "absolute",

      justifyContent: "center",
      alignItems: "center",

      width: 82,
      height: 82,
      borderRadius: 41,

      backgroundColor: theme.badgeBackground,

      borderWidth: 2,
      // borderColor: theme.primary,
      borderColor: "#22C55E",
    },

    centerTitle: {
      ...TYPOGRAPHY.body,

      color: theme.textHighlight,

      textAlign: "center",
    },
  });
