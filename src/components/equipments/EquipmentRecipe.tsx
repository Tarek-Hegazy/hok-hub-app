import React, { useMemo, useState } from "react";
import { View, StyleSheet, I18nManager } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

import RecipeItemRenderer from "./RecipeItemRenderer";
import SectionHead from "../shared/SectionHead";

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
  });
