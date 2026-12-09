import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";

// --- 1. تم تغيير مصدر استيراد النوع 'Spell' ---
import { Spell } from "../../store/slices/spellsSlice";

interface Props {
  spell: Spell;
  // يمكن إضافة onPress هنا لو احتجت تفتح مودال تفاصيل التعويذة
  // onPress?: (spell: Spell) => void;
}

export default function SpellAvatar({ spell }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.container}>
      {/* 2. استخدام مكون الصورة الآمن */}
      <ImageWithFallback uri={spell.image_url} style={styles.avatar} />
      {/* 3. استخدام الوصول الآمن للاسم */}
      <Text style={styles.name} numberOfLines={2}>
        {spell.name?.ar}
      </Text>
    </View>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    container: {
      alignItems: "center",
      margin: 5,
      width: 70,
    },
    avatar: {
      width: 50,
      height: 50,
      borderRadius: 25, // التعويذات غالبًا مربعة
      borderWidth: 1.5,
      borderColor: theme.primary,
    },
    name: {
      ...TYPOGRAPHY.caption,
      fontSize: 11,
      color: theme.textPrimary,
      marginTop: 5,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });
}
