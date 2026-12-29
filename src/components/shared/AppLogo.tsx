// src/components/shared/AppLogo.tsx
//
// شعار التطبيق من ملف واحد (assets/logo.webp) — WebP بنفس الجودة وحجم أقل. أي مكان عايز اللوجو بيستخدم
// المكوّن ده بحجم، فلو الصورة اتغيرت بتتغير في كل الشاشات مرة واحدة.

import React from "react";
import { Image, StyleSheet, View, ViewStyle } from "react-native";

interface Props {
  size?: number;
  style?: ViewStyle;
}

export default function AppLogo({ size = 76, style }: Props) {
  return (
    // القص على حد الدايرة الذهبية بالظبط: الصورة بقت بخلفية شفافة بره الحلقة،
    // والـoverflow ده حزام أمان لو أي نسخة مستقبلية رجعت بخلفية مربعة.
    <View
      style={[{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }, style]}
    >
      <Image
        source={require("../../../assets/logo.webp")}
        style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
        resizeMode="contain"
        accessibilityLabel="شعار HOK Hub"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: "100%", height: "100%" },
});
