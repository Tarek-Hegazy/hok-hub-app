import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { SEASONAL_TAG } from "../../lib/seasonal";

interface Props {
  /** صغير = على كارت الشبكة، عادي = في شاشة التفاصيل. */
  size?: "small" | "normal";
  label?: string;
}

/** شارة «موسمي» — بتفضل بنفس اللون في الوضعين لأنها على خلفية ذهبية خفيفة. */
export default function SeasonalBadge({ size = "normal", label = SEASONAL_TAG }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme, size), [theme, size]);

  return (
    <View style={styles.badge} accessibilityLabel={label}>
      <Ionicons
        name="hourglass-outline"
        size={size === "small" ? 8 : 11}
        color={theme.goldBright}
      />
      {/* الشارة تاج صغير: حجم خطها ثابت مهما كان إعداد حجم الخط في الجهاز،
          عشان تفضل في مكانها ومتغطيش الصورة. */}
      <Text style={styles.text} allowFontScaling={false} maxFontSizeMultiplier={1}>
        {label}
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors, size: "small" | "normal") =>
  StyleSheet.create({
    badge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      // minHeight مش height: لو الجهاز بيكبّر الخط (font scale) النص بيكبر
      // والشارة بتطلع برّه الصندوق وتركب على صورة المعدة (شكوى المختبر
      // ٣٠ ديسمبر — طارق شايفها صح عنده لأن حجم خط جهازه عادي).
      minHeight: size === "small" ? 15 : 20,
      paddingHorizontal: size === "small" ? 4 : 7,
      borderRadius: 999,
      backgroundColor: theme.goldWash,
      borderWidth: 1,
      borderColor: theme.goldBorder,
    },
    text: {
      fontFamily: APP_FONT.bold,
      fontSize: size === "small" ? 8 : 10.5,
      lineHeight: size === "small" ? 12 : 15,
      color: theme.goldBright,
      writingDirection: "rtl",
    },
  });
