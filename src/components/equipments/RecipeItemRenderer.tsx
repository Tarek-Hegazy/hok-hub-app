import React from "react";
import { useSelector } from "react-redux";

import { RootState } from "../../store/store";

import RecipeAvatar from "./RecipeAvatar";
import EquipmentAvatar from "../equipments/EquipmentAvatar";

interface Props {
  componentId: string;
  quantity?: number;

  expanded?: boolean;

  onPress?: () => void;
}

export default function RecipeItemRenderer({
  componentId,
  quantity = 1,
  expanded = false,
  onPress,
}: Props) {
  const recipeComponents = useSelector(
    (state: RootState) => state.recipeComponents.data,
  );

  const equipments = useSelector((state: RootState) => state.equipment.data);

  const recipeComponent = recipeComponents.find(
    (item) => item.id === componentId,
  );

  if (recipeComponent) {
    return (
      <RecipeAvatar
        componentId={componentId}
        quantity={quantity}
        expanded={expanded}
        onPress={onPress}
      />
    );
  }

  const equipment = equipments.find((item) => item.id === componentId);

  if (equipment) {
    return <EquipmentAvatar itemId={componentId} />;
  }

  return (
    <RecipeAvatar
      componentId={componentId}
      quantity={quantity}
      expanded={expanded}
      onPress={onPress}
    />
  );
}
