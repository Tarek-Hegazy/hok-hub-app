import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, I18nManager } from "react-native";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { RADIUS, BORDER, SPACING } from "../../theme/layout";
import { RootState } from "../../store/store";

import RecipeItemRenderer from "./RecipeItemRenderer";
import SectionHead from "../shared/SectionHead";
import { decodeUnicodeEscapes } from "../heroes/heroData";

interface RecipeItem {
  item_id: string;
  quantity: number;
}

interface Props {
  recipe?: RecipeItem[] | null;
}

export default function EquipmentRecipe({ recipe }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);

  const components = useSelector(
    (state: RootState) => state.recipeComponents.data,
  );

  const expandedComponent = expandedRecipeId
    ? components.find((component) => component.id === expandedRecipeId)
    : undefined;

  if (!recipe || recipe.length === 0) {
    return null;
  }

  const expandedName = expandedComponent
    ? decodeUnicodeEscapes(expandedComponent.name?.ar || expandedRecipeId || "")
    : "";
  const expandedDescription = expandedComponent?.short_description?.ar
    ? decodeUnicodeEscapes(expandedComponent.short_description.ar)
    : "";
  const expandedAttributes = expandedComponent?.attributes?.slice(0, 3) ?? [];

  return (
    <View style={styles.container}>
      <SectionHead title="الوصفة" />

      <View style={styles.row}>
        {recipe.map((item) => (
          <RecipeItemRenderer
            key={item.item_id}
            componentId={item.item_id}
            quantity={item.quantity}
            expanded={expandedRecipeId === item.item_id}
            onPress={() =>
              setExpandedRecipeId((prev) =>
                prev === item.item_id ? null : item.item_id,
              )
            }
          />
        ))}
      </View>

      {expandedComponent ? (
        <View style={styles.detail}>
          <View style={styles.detailHead}>
            <Text numberOfLines={1} style={styles.detailTitle}>
              {expandedName}
            </Text>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="إغلاق وصف المكوّن"
              hitSlop={8}
              onPress={() => setExpandedRecipeId(null)}
              style={styles.detailClose}
            >
              <Ionicons name="close" size={16} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {!!expandedDescription && (
            <Text style={styles.detailDescription}>{expandedDescription}</Text>
          )}

          {expandedAttributes.map((attr, index) => (
            <Text key={index} style={styles.detailAttribute}>
              {`• ${decodeUnicodeEscapes(attr.name?.ar || "")}: ${attr.value}`}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 2 },

    row: {
      flexDirection: I18nManager.isRTL ? "row" : "row-reverse",
      gap: 7,
      paddingHorizontal: 14,
    },

    detail: {
      marginTop: SPACING.sm,
      marginHorizontal: 14,
      padding: SPACING.md,
      gap: 4,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.backgroundSecondary,
    },

    detailHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: SPACING.sm,
    },

    detailTitle: {
      flex: 1,
      fontFamily: APP_FONT.bold,
      fontSize: 12,
      lineHeight: 18,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
    },

    detailClose: {
      width: 28,
      height: 28,
      borderRadius: RADIUS.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.surfaceElevated,
    },

    detailDescription: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },

    detailAttribute: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      lineHeight: 18,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
