import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet } from "react-native";

import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { RADIUS, SPACING } from "../../theme/layout";

import RecipeItemRenderer from "./RecipeItemRenderer";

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

  if (!recipe || recipe.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>الوصفة</Text>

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
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginHorizontal: 16,
      marginTop: 6,
      marginBottom: 8,

      padding: SPACING.md,

      // backgroundColor: theme.backgroundSecondary,

      // borderRadius: RADIUS.lg,

      // borderWidth: 1,
      // borderColor: theme.border,
    },

    title: {
      ...TYPOGRAPHY.bigCaption,

      fontSize: 13,

      color: theme.textHighlight,

      marginBottom: 6,
    },

    row: {
      flexDirection: "row-reverse",

      flexWrap: "wrap",

      justifyContent: "center",

      gap: 8,
    },
  });
