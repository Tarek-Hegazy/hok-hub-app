// src/components/profile/ColorSelector.tsx

import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  ColorValue,
} from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { ProfileColor } from "../../store/slices/colorsSlice";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import TimeBadge from "../backgrounds/TimeBadge";
import GradientText from "../shared/GradientText"; // ✨ ١. استيراد المكون السحري

// --- المكون الداخلي (النسخة المُرقاة) ---
const ColorItem = ({
  item,
  isOwned,
  isActive,
  onEquip,
  onBuy,
}: {
  item: ProfileColor;
  isOwned: boolean;
  isActive: boolean;
  onEquip: (item: ProfileColor) => void;
  onBuy: (item: ProfileColor) => void;
}) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  return (
    <TouchableOpacity
      style={styles.colorItemContainer}
      onPress={() => (isOwned ? onEquip(item) : onBuy(item))}
    >
      <View style={styles.colorVisualWrapper}>
        <GradientText colors={item.colors} style={styles.colorPreviewText}>
          HOK Hub
        </GradientText>
      </View>

      <View style={styles.topRightContainer}>
        {item.is_pro && (
          <View style={styles.proBadge}>
            <Text style={styles.proBadgeText}>PRO</Text>
          </View>
        )}
        {item.available_until && (
          <TimeBadge endDate={item.available_until} size="small" />
        )}
        {!isOwned && item.cost === 0 && !item.is_free && (
          <View style={styles.freeBadge}>
            <Text style={styles.freeBadgeText}>مجاني</Text>
          </View>
        )}
      </View>
      {!isOwned && (
        <View style={styles.lockOverlay}>
          {/* ✨ ١. الحاوية الجديدة للأيقونة والسعر */}
          <View style={styles.priceContainer}>
            <Ionicons name="lock-closed-outline" size={12} color="#FFF" />
            <Text style={styles.costText}>
              {item.cost > 0 ? `${item.cost} نقطة` : "متاح"}
            </Text>
          </View>
        </View>
      )}
      {/* ✨ ٢. أضف شارة علامة الصح هنا */}
      {isActive && (
        <View style={styles.bottomLeftContainer}>
          <Ionicons name="checkmark-circle" size={18} color={theme.accent} />
        </View>
      )}
    </TouchableOpacity>
  );
};

// --- باقي المكون كما هو ---
interface Props {
  onBack: () => void;
  onEquipColor: (item: ProfileColor) => void;
  onBuyColor: (item: ProfileColor) => void;
}

export default function ColorSelector({
  onBack,
  onEquipColor,
  onBuyColor,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const profile = useSelector((state: RootState) => state.profile.profile);
  const { allColors, ownedColorIds, status } = useSelector(
    (state: RootState) => state.colors,
  );

  const sortedColors = useMemo(() => {
    return [...allColors]
      .filter((item) => item.is_active || ownedColorIds.includes(item.id))
      .sort((a, b) => {
        const aIsOwned = ownedColorIds.includes(a.id) || a.is_free;
        const bIsOwned = ownedColorIds.includes(b.id) || b.is_free;
        if (a.id === profile?.active_color_id) return -1;
        if (b.id === profile?.active_color_id) return 1;
        if (aIsOwned && !bIsOwned) return -1;
        if (!aIsOwned && bIsOwned) return 1;
        return a.cost - b.cost;
      });
  }, [allColors, ownedColorIds, profile]);

  if (status === "loading" && sortedColors.length === 0) {
    return (
      <ActivityIndicator
        size="large"
        style={{ flex: 1, justifyContent: "center" }}
      />
    );
  }

  return (
    <>
      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Ionicons
          name="chevron-forward-outline"
          size={24}
          color={theme.textPrimary}
        />
        <Text style={styles.title}>تغيير لون الاسم</Text>
      </TouchableOpacity>
      <FlatList
        data={sortedColors}
        keyExtractor={(item) => item.id}
        numColumns={2} // تم تعديله لعمودين ليتناسب مع حجم النص
        contentContainerStyle={styles.gridContainer}
        renderItem={({ item }) => {
          const isOwned = ownedColorIds.includes(item.id) || item.is_free;
          return (
            <ColorItem
              item={item}
              isOwned={isOwned}
              isActive={profile?.active_color_id === item.id}
              onEquip={onEquipColor}
              onBuy={onBuyColor}
            />
          );
        }}
      />
    </>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    title: {
      ...TYPOGRAPHY.h2,
      color: theme.textPrimary,
      textAlign: "right",
      marginRight: 10,
    },
    backButton: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 10,
      gap: 10,
      marginBottom: 15,
    },
    gridContainer: { paddingHorizontal: 5 },
    colorItemContainer: { flex: 1 / 2, aspectRatio: 2.5, padding: 5 }, // تعديل النسبة
    // activeItem: { backgroundColor: theme.surface, borderRadius: 8 },
    colorVisualWrapper: {
      width: "100%",
      height: "100%",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
      overflow: "hidden",
      justifyContent: "center",
      alignItems: "center",
    },
    colorPreviewText: { ...TYPOGRAPHY.h2, fontFamily: APP_FONT.bold }, // ✨ ٣. ستايل جديد للنص
    lockOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.4)", // الشفافية التي حددتها
      borderRadius: 8,
      justifyContent: "flex-end", // ◀️ يدفع المحتوى للأسفل
    },
    priceContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      // backgroundColor: "rgba(0,0,0,0.5)",
      paddingVertical: 3,
      borderBottomLeftRadius: 8,
      borderBottomRightRadius: 8,
    },

    // ✨ ٣. عدّل ستايل costText (أزل marginTop)
    costText: {
      ...TYPOGRAPHY.caption,
      color: "#FFF",
      fontFamily: APP_FONT.bold,
      fontSize: 10,
      marginRight: 4, // مسافة بين الأيقونة والنص
    },
    // costText: {
    //   ...TYPOGRAPHY.caption,
    //   color: "#FFF",
    //   fontFamily: APP_FONT.bold,
    //   marginTop: 2,
    //   fontSize: 8,
    // },
    bottomLeftContainer: {
      position: "absolute",
      bottom: 8,
      left: 8,
      backgroundColor: "rgba(255, 255, 255, 0.9)",
      borderRadius: 15,
      padding: 1,
      zIndex: 20,
    },
    topRightContainer: {
      position: "absolute",
      top: 4,
      right: 4,
      flexDirection: "row-reverse",
      zIndex: 1,
    },
    proBadge: {
      backgroundColor: theme.accent,
      paddingHorizontal: 4,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 2,
    },
    proBadgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
      fontSize: 6,
    },
    freeBadge: {
      backgroundColor: "#28a745",
      paddingHorizontal: 4,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 2,
    },
    freeBadgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
      fontSize: 6,
    },
  });
