// src/components/profile/GuestProfileHeader.tsx

import React from "react";
import { View, Text, StyleSheet, ImageBackground } from "react-native"; // ✨ إضافة ImageBackground
import { TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";

// ✨ إضافة الصورة الافتراضية للخلفية ✨
const defaultBackground = require("../../assets/images/heroes.jpg");

interface Props {
  theme: ThemeColors;
}

export default function GuestProfileHeader({ theme }: Props) {
  const styles = createStyles(theme);

  return (
    // ✨ استخدام ImageBackground هنا ✨
    <ImageBackground
      source={defaultBackground} // دائمًا استخدم الخلفية الافتراضية
      style={styles.profileHeaderContainer}
    >
      <View style={styles.headerOverlay}>
        <ImageWithFallback uri={null} style={styles.avatar} />
        <Text style={styles.username}>زائر</Text>
        <Text style={styles.guestSubtitle}>
          سجل دخولك لاستكشاف كل المميزات!
        </Text>
      </View>
    </ImageBackground>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    profileHeaderContainer: {
      height: 220,
      justifyContent: "flex-end",
      alignItems: "center",
      paddingBottom: 20,
      marginBottom: 5,
      marginTop: 0,
      paddingTop: 24,
      backgroundColor: theme.surface, // يظل للـ fallback إذا لم تُحمل الصورة لأي سبب
    },
    headerOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "center",
      alignItems: "center",
    },
    avatar: {
      width: 90,
      height: 90,
      borderRadius: 45,
      borderWidth: 3,
      borderColor: theme.primary,
      marginBottom: 10,
    },
    username: {
      ...TYPOGRAPHY.h1,
      color: theme.onImage,
      textShadowColor: "rgba(0, 0, 0, 0.75)", // إضافة تأثير ظل للنص ليكون أوضح على الخلفية
      textShadowOffset: { width: -1, height: 1 },
      textShadowRadius: 10,
    },
    guestSubtitle: {
      ...TYPOGRAPHY.body,
      color: "rgba(255,255,255,0.8)",
      marginTop: 4,
    },
  });
