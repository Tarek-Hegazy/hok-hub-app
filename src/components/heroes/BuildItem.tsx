import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSelector } from "react-redux"; // --- 1. استيراد useSelector ---
import { RootState } from "../../store/store"; // --- 1. استيراد RootState ---
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback"; // --- 1. استيراد المكون الآمن ---

interface Props {
  itemId: string;
}

export default function BuildItem({ itemId }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  // --- 2. البحث عن المعدة في البيانات الحقيقية من الـ Store ---
  const allItems = useSelector((state: RootState) => state.equipment.data);
  // const item = allItems.find((eq) => eq.id === itemId);
  const item = useSelector((state: RootState) =>
    state.equipment.data.find((eq) => eq.id === itemId),
  );
  // --- 👇 2. ضيف كود الاختبار ده 👇 ---
  useEffect(() => {
    // هيشتغل مرة واحدة بس لما المكون يترسم
    if (!item) {
      // لو ملقهوش، اطبع أول 10 IDs متاحة عشان نقارن
      const availableIds = allItems.map((i) => i.id).slice(0, 10);
    }
  }, []);
  // --- 👆 نهاية كود الاختبار 👆 ---
  // لو المعدة مش موجودة في الـ Store، لا نعرض أي شيء
  if (!item) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* --- 3. استخدام مكون الصورة الآمن --- */}
      <ImageWithFallback uri={item.image_url} style={styles.itemImage} />
      {/* --- 4. استخدام الوصول الآمن للاسم --- */}
      <Text style={styles.itemName} numberOfLines={2}>
        {item.name?.ar}
      </Text>
    </View>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    container: {
      flexDirection: "column",
      alignItems: "center",
      // marginBottom: 10,
      backgroundColor: "rgba(26, 41, 56, 0.5)",
      padding: 8,
      borderRadius: 8,
      width: "33%",
    },
    itemImage: {
      width: 40,
      height: 40,
      borderRadius: 20, // تم تعديلها لتكون مربعة بحواف دائرية
      borderWidth: 1.5,
      borderColor: theme.primary,
    },
    itemName: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      textAlign: "center",
      // flex: 1,
      marginTop: 5,
      // writingDirection: "rtl",
    },
  });
}
