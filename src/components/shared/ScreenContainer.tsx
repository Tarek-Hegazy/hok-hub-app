import React, { useMemo } from "react";
import { StyleSheet, ImageBackground, View } from "react-native";
import { SafeAreaView, Edge } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

interface Props {
  children: React.ReactNode;
  withImage?: boolean;
  backgroundImageUri?: string | null;
  withOverlay?: boolean; // 1. خاصية جديدة للتحكم في الـ Overlay
  blurRadius?: number; // 2. خاصية جديدة للتحكم في الـ Blur
  edges?: Edge[];
  /**
   * من غير SafeAreaView خالص: للشاشات اللي بتظبّط الـinsets بنفسها (هيدر
   * ثابت + بار سفلي). الحاوية كانت بتضيف نفس الـinset تاني فوقهم، فالفراغ
   * كان بيتضاعف فوق وتحت.
   */
  bare?: boolean;
}

export default function ScreenContainer({
  children,
  withImage = false,
  backgroundImageUri,
  withOverlay = true, // القيمة الافتراضية true (يعني هيظهر دايمًا إلا لو منعناه)
  blurRadius = 2, // القيمة الافتراضية 2
  edges,
  bare = false,
}: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  let finalImageUri: string | null | undefined = null;
  if (withImage) {
    if (backgroundImageUri) {
      finalImageUri = backgroundImageUri;
    } else {
      finalImageUri = theme.backgroundImage;
    }
  }

  const content = (
    <>
      {finalImageUri && (
        <>
          <ImageBackground
            source={{ uri: finalImageUri }}
            style={StyleSheet.absoluteFillObject}
            blurRadius={blurRadius} // 3. استخدام قيمة الـ blur الديناميكية
          />
          {/* 4. عرض الـ Overlay فقط لو withOverlay بـ true */}
          {withOverlay && <View style={styles.overlay} />}
        </>
      )}
      {children}
    </>
  );

  if (bare) {
    return <View style={styles.container}>{content}</View>;
  }

  // الهيدر (StackNavigator أو CustomHeader جوه الشاشة) بيحجز مساحة شريط
  // الحالة بنفسه، فالـinset العلوي هنا كان بيتحسب مرتين ويسيب فراغ كبير تحت
  // الهيدر. الافتراضي بقى من غير «top»، والشاشات اللي مالهاش هيدر خالص
  // (تسجيل الدخول واستكمال البيانات) بتبعت edges فيها «top» بنفسها.
  return (
    <SafeAreaView style={styles.container} edges={edges ?? ["left", "right", "bottom"]}>
      {content}
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
      // paddingHorizontal: 15,
    },
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: mode === "dark" ? "rgba(10, 16, 26, 0.8)" : "rgba(255, 255, 255, 0.3)",
    },
  });
