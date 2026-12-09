// src/components/backgrounds/BackgroundItem.tsx

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { ProfileBackground } from "../../store/slices/backgroundsSlice";
import TimeBadge from "./TimeBadge";
import ImageWithFallback from "../shared/ImageWithFallback";

// ١. ✨ تعديل أنواع دوال onPress
interface Props {
  item: ProfileBackground;
  isOwned: boolean;
  onBuy: (item: ProfileBackground) => void;
  onEquip: (item: ProfileBackground) => void;
  onPreview: (item: ProfileBackground) => void;
  onGift: (item: ProfileBackground) => void;
  isPro: boolean;
  isActive: boolean;
  isConnected: boolean | null;
}

export default function BackgroundItem({
  item,
  onPreview,
  isOwned,
  onBuy,
  onEquip,
  onGift,
  isActive,
  isPro,
  isConnected,
}: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const canBeGifted =
    item.is_giftable &&
    (item.gift_limit === null || (item.gift_count || 0) < item.gift_limit);
  const isDisabled = isConnected === false;

  return (
    <View style={styles.itemContainer}>
      <View style={styles.backgroundImageContainer}>
        <ImageWithFallback
          uri={item.image_url}
          style={StyleSheet.absoluteFill}
        />

        {isDisabled && <View style={styles.disabledOverlay} />}

        {/* ٢. ✨ تعديل onPress لتمرير item */}
        {!isOwned && (
          <TouchableOpacity
            style={styles.overlay}
            onPress={() => onBuy(item)}
            disabled={isDisabled}
          >
            <Ionicons name="lock-closed" size={32} color="#FFF" />
            <Text style={styles.costText}>
              {item.cost > 0 ? `${item.cost} نقطة` : "مجاني"}
            </Text>
          </TouchableOpacity>
        )}

        {isOwned && (
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={() => onEquip(item)}
            disabled={isDisabled}
          />
        )}

        <View style={styles.topRightContainer}>
          {isPro && (
            <View style={styles.proBadge}>
              <Text style={styles.proBadgeText}>برو</Text>
            </View>
          )}
          {item.available_until && (
            <>
              {!isOwned && <TimeBadge endDate={item.available_until} />}
              {isOwned && (
                <View style={styles.limitedBadge}>
                  <Text style={styles.limitedBadgeText}>محدود</Text>
                </View>
              )}
            </>
          )}
          {!isOwned && item.cost === 0 && !item.is_free && (
            <View style={styles.freeBadge}>
              <Text style={styles.freeBadgeText}>مجاني</Text>
            </View>
          )}
        </View>

        {isActive && (
          <View style={styles.bottomLeftContainer}>
            <Ionicons name="checkmark-circle" size={24} color={theme.accent} />
          </View>
        )}

        <View style={styles.bottomRightContainer}>
          <TouchableOpacity
            style={styles.actionIcon}
            onPress={() => onPreview(item)}
          >
            <Ionicons name="eye-outline" size={18} color="#FFF" />
          </TouchableOpacity>
          {canBeGifted && (
            <TouchableOpacity
              style={styles.actionIcon}
              onPress={() => onGift(item)}
              disabled={isDisabled}
            >
              <Ionicons name="gift-outline" size={18} color="#FFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// الستايلات كما هي مع إضافة ستايل التعطيل
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    itemContainer: { width: "50%", padding: 5 },
    backgroundImageContainer: {
      flex: 1,
      aspectRatio: 10 / 12,
      borderRadius: 8,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.border,
    },
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
    },
    // ✨ ٤. إضافة ستايل طبقة التعتيم
    disabledOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(50,50,50,0.5)", // طبقة رمادية إضافية
      zIndex: 10, // للتأكد من أنها فوق كل شيء عدا الأيقونات
    },
    costText: {
      ...TYPOGRAPHY.h3,
      color: "#FFF",
      fontFamily: APP_FONT.bold,
      marginTop: 5,
    },
    topRightContainer: {
      position: "absolute",
      top: 8,
      right: 8,
      flexDirection: "row-reverse",
      zIndex: 20, // فوق طبقة التعطيل
    },
    bottomLeftContainer: {
      position: "absolute",
      bottom: 8,
      left: 8,
      backgroundColor: "rgba(255, 255, 255, 0.9)",
      borderRadius: 15,
      padding: 1,
      zIndex: 20,
    },
    bottomRightContainer: {
      position: "absolute",
      bottom: 8,
      right: 8,
      flexDirection: "row-reverse",
      zIndex: 20,
    },
    proBadge: {
      backgroundColor: theme.accent,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 4,
    },
    proBadgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
    },
    limitedBadge: {
      backgroundColor: theme.error,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 4,
    },
    limitedBadgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
    },
    freeBadge: {
      backgroundColor: "#28a745",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 4,
      marginLeft: 4,
    },
    freeBadgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
    },
    actionIcon: {
      backgroundColor: "rgba(0,0,0,0.5)",
      borderRadius: 15,
      padding: 4,
      marginLeft: 6,
    },
  });
