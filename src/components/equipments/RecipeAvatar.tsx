import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";
import { TYPOGRAPHY } from "../../theme/typography";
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
      <View>
        <ImageWithFallback
          uri={component?.image_url}
          style={[styles.avatar, expanded && styles.avatarExpanded]}
        />

        {quantity > 1 && (
          <View style={styles.quantityBadge}>
            <Text style={styles.quantityText}>x{quantity}</Text>
          </View>
        )}
      </View>

      <Text
        numberOfLines={2}
        style={[styles.name, expanded && styles.nameExpanded]}
      >
        {displayName}
      </Text>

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
      alignItems: "center",
      width: 80,
    },

    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1.5,
      overflow: "hidden",
    },

    avatarExpanded: {
      borderColor: theme.primary,
    },

    name: {
      ...TYPOGRAPHY.caption,
      fontSize: 10,
      color: theme.textPrimary,
      textAlign: "center",
      marginTop: 4,
    },
    nameExpanded: {
      color: theme.primary,
    },
    arrow: {
      fontSize: 12,

      color: theme.primary,

      marginTop: 2,

      marginBottom: 4,
    },
    quantityBadge: {
      position: "absolute",
      bottom: -2,
      right: -2,

      minWidth: 18,
      height: 18,

      borderRadius: 9,

      backgroundColor: theme.accent,

      justifyContent: "center",
      alignItems: "center",
    },

    quantityText: {
      fontSize: 9,
      color: theme.onAccent,
      fontWeight: "700",
    },

    expansionCard: {
      marginTop: 6,

      width: 170,

      backgroundColor: theme.backgroundSecondary,

      borderWidth: 1.5,
      borderColor: theme.accent,

      borderRadius: 10,

      padding: 8,
      ...getSchemeShadows(mode).card,
    },
    description: {
      ...TYPOGRAPHY.caption,

      fontSize: 10,

      color: theme.textSecondary,

      textAlign: "right",
      writingDirection: "rtl",

      marginBottom: 6,
    },

    attribute: {
      ...TYPOGRAPHY.caption,

      fontSize: 10,

      color: theme.textPrimary,

      marginTop: 2,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
