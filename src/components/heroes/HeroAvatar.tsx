import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";
import { TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { getHeroWorldIcon, getRoleLabels, localizedText } from "./heroData";

const ROLE_COLORS: { [key: string]: string } = {
  Tank: "#D97706",
  Fighter: "#DC2626",
  Assassin: "#A855F7",
  Mage: "#3B82F6",
  Marksman: "#CA8A04",
  Support: "#16A34A",
  Default: "#7F8C8D",
};

interface Props {
  heroId: string;
  showName?: boolean;

  borderColor?: string;
  size?: number;
  onPress?: () => void;
}

export default function HeroAvatar({
  heroId,
  showName = true,
  borderColor,
  size = 52,
  onPress,
}: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const allHeroes = useSelector((state: RootState) => state.heroes.data);

  const hero = allHeroes.find((h) => String(h.id) === String(heroId));

  const role = getRoleLabels(hero?.role)[0]?.en || "Default";

  const finalBorderColor = borderColor || ROLE_COLORS[role] || ROLE_COLORS.Default;

  const heroName = hero ? localizedText(hero.name, "بطل غير معروف") : "بطل غير معروف";

  const content = (
    <>
      <ImageWithFallback
        uri={hero?.image_url || hero?.full_image_url || (hero ? getHeroWorldIcon(hero) : undefined)}
        style={[
          styles.avatar,
          { width: size, height: size, borderRadius: size / 2 },
          {
            borderColor: finalBorderColor,
          },
        ]}
      />

      {showName && (
        <Text numberOfLines={1} style={styles.name}>
          {heroName}
        </Text>
      )}
    </>
  );

  if (onPress)
    return (
      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.78}
        onPress={onPress}
        style={[styles.container, { width: size + 12 }]}
      >
        {content}
      </TouchableOpacity>
    );
  return <View style={[styles.container, { width: size + 12 }]}>{content}</View>;
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      width: 64,

      alignItems: "center",
    },

    avatar: {
      borderWidth: 2.5,
      overflow: "hidden",
    },

    name: {
      ...TYPOGRAPHY.badge,

      color: theme.textPrimary,

      marginTop: 5,

      textAlign: "center",

      width: "100%",
    },
  });
