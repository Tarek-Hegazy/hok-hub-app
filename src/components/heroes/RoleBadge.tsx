import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ColorValue } from "react-native";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { Hero } from "../../store/slices/heroesSlice";
import { getRoleLabels, localizedText } from "./heroData";

// 1. تعريف تدرجات لونية لكل دور
const ROLE_COLORS: { [key: string]: [ColorValue, ColorValue] } = {
  Tank: ["#E67E22", "#D35400"],
  Fighter: ["#E74C3C", "#C0392B"],
  Assassin: ["#9B59B6", "#8E44AD"],
  Mage: ["#3498DB", "#2980B9"],
  Marksman: ["#F1C40F", "#F39C12"],
  Support: ["#2ECC71", "#27AE60"],
  Default: ["#95A5A6", "#7F8C8D"],
};

interface Props {
  hero: Hero;
}

export default function RoleBadge({ hero }: Props) {
  const mainRole = getRoleLabels(hero.role)[0]?.en || "Default";
  const gradientColors = ROLE_COLORS[mainRole] || ROLE_COLORS.Default;

  return (
    <View style={styles.badgeContainer}>
      {/* 2. الخلفية المتدرجة الأساسية */}
      <LinearGradient
        colors={gradientColors}
        style={styles.backgroundGradient}
      />
      {/* 3. إضافة لمعة علوية لإعطاء إحساس بالزجاج */}
      <LinearGradient
        colors={["rgba(255, 255, 255, 0.4)", "transparent"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.4 }}
        style={styles.highlightGradient}
      />
      <Text style={styles.heroName} numberOfLines={1}>
        {localizedText(hero.name, "بطل")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badgeContainer: {
    height: 38,
    width: "85%", // عرض البادج
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden", // مهم جدًا لإخفاء زوائد التدرج
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.2)", // إطار أبيض شفاف
  },
  backgroundGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  highlightGradient: {
    ...StyleSheet.absoluteFillObject,
    height: "60%", // اللمعة تغطي الجزء العلوي فقط
  },
  heroName: {
    ...TYPOGRAPHY.caption,
    fontSize: 14,
    fontFamily: APP_FONT.bold,
    color: "#FFFFFF",
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
