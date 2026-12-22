// src/components/home/SectionTile.tsx
//
// One tile of the «استكشف الأقسام» grid: full-bleed artwork, a dark gradient
// under the copy so the title and subtitle always read, and the small arrow.
//
// Compact by design: six tiles have to fit two per row in three rows without
// pushing the rest of the home page off the screen, so the height is fixed
// instead of following the artwork's aspect ratio.

import React, { memo, useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, ImageSourcePropType } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { RADIUS } from "../../theme/layout";
import { logAppError } from "../../lib/errorLog";

interface Props {
  title: string;
  subtitle?: string;
  imageSource: ImageSourcePropType;
  onPress: () => void;
}

function SectionTile({ title, subtitle, imageSource, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // كارت فاضي من غير تفسير مش مقبول: لو الصورة فشلت في الجهاز بنسجّل الخطأ
  // مرة واحدة عشان يبان في لوحة الأخطاء، وبنعرض خلفية متدرجة بدل الفراغ.
  const [imageFailed, setImageFailed] = useState(false);
  const onImageError = useCallback(() => {
    setImageFailed(true);
    void logAppError({
      errorType: "image",
      message: `section art failed: ${title}`,
      screen: "Home",
    });
  }, [title]);

  return (
    <TouchableOpacity
      style={[styles.card, imageFailed && styles.cardFallback]}
      activeOpacity={0.9}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title} — ${subtitle}` : title}
    >
      {/* resizeMethod="resize": أندرويد كان بيفكّ الصورة بمقاسها الأصلي
          (1275×718 ≈ 3.6MB في الرام للكارت الواحد، ٦ كروت = ~22MB) وبعدين
          يصغّرها للعرض. مع "resize" بيتصغّر لمساحة العرض قبل الفك، وده اللي
          كان بيخلي «استكشف المزيد» تقيلة وتقفل التطبيق على الأجهزة الصغيرة.
          fadeDuration={0}: مفيش تلاشي عند كل رجوع للشاشة. */}
      <Image
        source={imageSource}
        style={styles.image}
        resizeMode="cover"
        resizeMethod="resize"
        fadeDuration={0}
        onError={onImageError}
      />
      <LinearGradient
        colors={theme.scrimStrong}
        locations={[0.3, 0.7, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {/* الوصف بيلفّ سطرين بدل ما يتقطع بـ«…» على الشاشات الضيقة. */}
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={styles.arrow}>
        <Text style={styles.arrowGlyph}>‹</Text>
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      height: 108,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: theme.goldRim,
      overflow: "hidden",
      backgroundColor: theme.surface,
      justifyContent: "flex-end",
    },
    image: {
      position: "absolute",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
    },
    cardFallback: {
      backgroundColor: theme.surfaceElevated,
    },
    textWrap: {
      paddingLeft: 30,
      paddingRight: 10,
      paddingBottom: 9,
      alignItems: "flex-end",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 17,
      lineHeight: 23,
      color: theme.onImageBright,
      writingDirection: "rtl",
      textAlign: "right",
      textShadowColor: theme.textShadowInk,
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 6,
    },
    subtitle: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 16,
      color: theme.onImageBody,
      writingDirection: "rtl",
      textAlign: "right",
    },
    arrow: {
      position: "absolute",
      left: 8,
      bottom: 10,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.inkPill,
      borderWidth: 1,
      borderColor: theme.goldRim,
    },
    arrowGlyph: {
      fontFamily: APP_FONT.bold,
      fontSize: 12,
      lineHeight: 14,
      color: theme.onImage,
    },
  });

// الكارت مش بيتغيّر غير لو العنوان/الصورة/الضغطة اتغيّروا، فأي re-render
// من الشاشة الأم (شبكة، ثيم، عدّاد) مابيعيدش رسم الصور والجريدينت.
export default memo(SectionTile);
