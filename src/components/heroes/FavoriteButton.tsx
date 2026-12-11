import React, { useMemo } from "react";
import { TouchableOpacity, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import { addFavorite, removeFavorite } from "../../store/slices/favoritesSlice";
import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

interface Props {
  hero: Hero;
  interactive?: boolean;
}

export default function FavoriteButton({ hero, interactive = true }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();

  const favoriteHeroIds = useSelector(
    (state: RootState) => state.favorites.heroIds,
  );

  const isFavorited = favoriteHeroIds.includes(hero.id);

  const handlePress = () => {
    if (isFavorited) {
      dispatch(removeFavorite(hero.id));
    } else {
      dispatch(addFavorite(hero.id));
    }
  };

  if (!interactive) {
    return (
      <View accessibilityElementsHidden style={styles.heartButton}>
        <Ionicons name="heart-outline" size={24} color={theme.accent} />
      </View>
    );
  }

  return (
    // 1. تم تعديل الـ style ليكون دائرة بخلفية
    <TouchableOpacity onPress={handlePress} style={styles.heartButton}>
      <Ionicons
        name={isFavorited ? "heart" : "heart-outline"}
        size={24} // تم تصغير الأيقونة لتناسب الدائرة
        // 2. تم تغيير اللون للذهبي والأبيض
        color={isFavorited ? theme.accent : theme.accent}
      />
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    heartButton: {
      // 3. Style جديد بالكامل للزرار
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "rgba(0, 0, 0, 0.4)",
      justifyContent: "center",
      alignItems: "center",
    },
  });
