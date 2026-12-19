import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";
import { APP_FONT } from "../../theme/typography";
import { RADIUS, BORDER } from "../../theme/layout";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface Props {
  componentId: string;
  quantity?: number;

  expanded?: boolean;

  onPress?: () => void;
}

export default function RecipeAvatar({
  componentId,
  quantity = 1,
  expanded = false,
  onPress,
}: Props) {
  const { theme, mode } = useTheme();

  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  const components = useSelector(
    (state: RootState) => state.recipeComponents.data,
  );

  const component = components.find((c) => c.id === componentId);

  const displayName = decodeUnicodeEscapes(component?.name?.ar || componentId.replace(/_/g, " "));

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={styles.container}
    >
      <View style={styles.ring}>
        <ImageWithFallback
          uri={component?.image_url}
          style={[styles.avatar, expanded && styles.avatarExpanded]}
        />
      </View>

      <Text
        numberOfLines={1}
        style={[styles.name, expanded && styles.nameExpanded]}
      >
        {displayName}
      </Text>

      <Text style={styles.quantityText}>{`×${quantity}`}</Text>

      {expanded && <View style={styles.expandedMark} />}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors, _mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      flex: 1,
      minWidth: 0,
      alignItems: "center",
      gap: 3,
      paddingVertical: 9,
      paddingHorizontal: 4,
      borderRadius: RADIUS.card,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },

    ring: {
      width: 34,
      height: 34,
      borderRadius: RADIUS.pill,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.backgroundSecondary,
      overflow: "hidden",
    },

    avatar: {
      width: 30,
      height: 30,
      borderRadius: RADIUS.pill,
    },

    avatarExpanded: {
      borderColor: theme.primary,
    },

    name: {
      fontFamily: APP_FONT.medium,
      fontSize: 10,
      lineHeight: 14,
      color: theme.sectionSubtitle,
      textAlign: "center",
    },
    nameExpanded: {
      color: theme.primary,
    },
    expandedMark: {
      width: 18,
      height: 2,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primary,
    },
    quantityText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10,
      lineHeight: 14,
      color: theme.goldBright,
      writingDirection: "ltr",
    },

  });
