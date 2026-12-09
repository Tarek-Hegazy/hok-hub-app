// src/components/backgrounds/TimeBadge.tsx

import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";

const formatTimeLeft = (milliseconds: number) => {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const days = Math.floor(totalSeconds / (3600 * 24));
  const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (days > 0) return `${days}ي ${hours}س`;
  if (hours > 0) return `${hours}س ${minutes}د`;
  if (minutes > 0) return `${minutes}د`;
  return "قريبًا";
};

// ١. ✨ تعريف أنواع البيانات (Props) للمكون
interface Props {
  endDate: string;
  size?: "small" | "default"; // size الآن خاصية اختيارية
}

export default function TimeBadge({ endDate, size = "default" }: Props) {
  // ٢. ✨ إضافة قيمة افتراضية
  const { theme } = useTheme();
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    const updateTimer = () => {
      const difference = new Date(endDate).getTime() - new Date().getTime();
      if (difference > 0) {
        setTimeLeft(formatTimeLeft(difference));
      } else {
        setTimeLeft("انتهى");
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 60000); // تحديث كل دقيقة

    return () => clearInterval(interval);
  }, [endDate]);

  const styles = StyleSheet.create({
    // ✨✨✨ هذا هو التعديل الوحيد ✨✨✨
    badge: {
      // تم حذف 'position', 'top', و 'left' من هنا
      backgroundColor: theme.error,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 4,
      elevation: 5,
    },
    badgeText: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.bold,
      color: "#FFF",
    },
    // ٣. ✨ إضافة ستايلات للحجم الصغير
    smallBadge: {
      paddingHorizontal: 4,
      paddingVertical: 1,
      marginLeft: 2,
    },
    smallBadgeText: {
      fontSize: 8,
    },
  });

  if (!timeLeft || timeLeft === "انتهى") {
    return null; // لا تعرض أي شيء إذا انتهى الوقت
  }

  return (
    <View style={[styles.badge, size === "small" && styles.smallBadge]}>
      <Text
        style={[styles.badgeText, size === "small" && styles.smallBadgeText]}
      >
        {timeLeft}
      </Text>
    </View>
  );
}
