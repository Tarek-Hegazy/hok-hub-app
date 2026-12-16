import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";
import { APP_FONT } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { getSchemeShadows } from "../../theme/shadows";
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

      {expanded && <Text style={styles.arrow}>▼</Text>}

      {expanded && component && (
        <View style={styles.expansionCard}>
          {!!component.short_description?.ar && (
            <Text style={styles.description}>
              {decodeUnicodeEscapes(component.short_description.ar)}
            </Text>
          )}

          {component.attributes?.slice(0, 3).map((attr, index) => (
            <Text key={index} style={styles.attribute}>
              • {decodeUnicodeEscapes(attr.name?.ar)}: {attr.value}
            </Text>
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      flex: 1,
      minWidth: 0,
      alignItems: "center",
      gap: 3,
      paddingVertical: 9,
      paddingHorizontal: 4,
      borderRadius: 12,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.goldHairline,
    },

    ring: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.2,
      borderColor: theme.goldBorder,
      backgroundColor: theme.backgroundSecondary,
      overflow: "hidden",
    },

    avatar: {
      width: 30,
      height: 30,
      borderRadius: 15,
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
    arrow: {
      fontSize: 11,
      color: theme.primary,
    },
    quantityText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10,
      lineHeight: 14,
      color: theme.primaryLight,
      writingDirection: "ltr",
    },

    expansionCard: {
      marginTop: 6,
      width: 170,
      backgroundColor: theme.backgroundSecondary,
      borderWidth: 1,
      borderColor: theme.goldBorder,
      borderRadius: 10,
      padding: 8,
      ...getSchemeShadows(mode).card,
    },
    description: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      lineHeight: 16,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 6,
    },
    attribute: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      lineHeight: 16,
      color: theme.textPrimary,
      marginTop: 2,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
