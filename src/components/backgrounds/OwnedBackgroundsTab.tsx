// src/components/backgrounds/OwnedBackgroundsTab.tsx

import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { Profile } from "../../store/slices/profileSlice";
import { ProfileBackground } from "../../store/slices/backgroundsSlice";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import BackgroundItem from "./BackgroundItem";

interface Props {
  owned: ProfileBackground[];
  profile: Profile | null;
  onEquip: (item: ProfileBackground) => void;
  onPreview: (item: ProfileBackground) => void; // ✨ Add this line
  onGift: (item: ProfileBackground) => void; // ✨
  theme: ThemeColors;
  isConnected: boolean | null; // استقبل الحالة
}

export default function OwnedBackgroundsTab({
  owned,
  profile,
  onEquip,
  onPreview,
  onGift,
  isConnected,
  theme,
}: Props) {
  const styles = createStyles(theme);
  if (owned.length === 0) {
    return <Text style={styles.emptyText}>أنت لا تمتلك أي خلفيات بعد.</Text>;
  }
  return (
    <ScrollView>
      <View style={styles.gridContainer}>
        {owned.map((item) => (
          <BackgroundItem
            key={item.id}
            item={item}
            isOwned={true}
            onEquip={() => onEquip(item)}
            onBuy={() => {}}
            isActive={profile?.active_background_id === item.id}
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
    emptyText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
      padding: 40,
    },
  });
