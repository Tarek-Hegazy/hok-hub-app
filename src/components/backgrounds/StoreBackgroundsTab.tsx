// src/components/backgrounds/StoreBackgroundsTab.tsx

import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { ProfileBackground } from "../../store/slices/backgroundsSlice";
import { ThemeColors } from "../../theme/theme";
import BackgroundItem from "./BackgroundItem";
import { TYPOGRAPHY } from "../../theme/typography";

interface Props {
  unowned: ProfileBackground[];
  onBuy: (item: ProfileBackground) => void;
  onPreview: (item: ProfileBackground) => void; // ✨ Add this line
  onGift: (item: ProfileBackground) => void; // ✨
  theme: ThemeColors;
  isConnected: boolean | null; // استقبل الحالة
}

export default function StoreBackgroundsTab({
  unowned,
  onBuy,
  onPreview,
  onGift,
  isConnected,
  theme,
}: Props) {
  const styles = createStyles(theme);

  if (unowned.length === 0) {
    // هذا الكود سيعمل الآن بشكل صحيح لأن الشاشة الرئيسية تتحدث بشكل سليم
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>
          رائع! لقد قمت بشراء كل الخلفيات المتاحة.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView>
      <View style={styles.gridContainer}>
        {unowned.map((item) => (
          <BackgroundItem
            key={item.id}
            item={item}
            isOwned={false}
            onBuy={() => onBuy(item)}
            onEquip={() => {}}
            isActive={false}
            isPro={item.is_pro} // ✨✨✨ أضف هذا السطر فقط ✨✨✨
            onPreview={() => onPreview(item)} // ✨ Add this line
            onGift={() => onGift(item)} // 3. ✨ مرر الـ prop للأسفل
            isConnected={isConnected} // مرر الحالة للأسفل
          />
        ))}
      </View>
    </ScrollView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    gridContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      padding: 10,
    },
    emptyContainer: {
      flex: 1, // سيملأ مساحة التبويب
      justifyContent: "center",
      alignItems: "center",
      padding: 40,
    },
    emptyText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
    },
  });
