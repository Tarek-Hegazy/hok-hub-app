// src/components/profile/UserAvatar.tsx

import React from "react";
import { View, StyleSheet } from "react-native";
import ImageWithFallback from "../shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { Image } from "expo-image";
import MaskedView from "@react-native-masked-view/masked-view";

interface Props {
  avatarUri: string | null | undefined;
  border: {
    image_url: string | null | undefined;
    mask_url: string | null | undefined;
  } | null;
  size: number;
}

export default function UserAvatar({ avatarUri, border, size }: Props) {
  const { theme } = useTheme();

  // الحالة الافتراضية (سليمة)
  if (!border || !border.image_url || !border.mask_url) {
    return (
      <ImageWithFallback
        uri={avatarUri}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: theme.primary,
        }}
      />
    );
  }

  // --- الحالة الاحترافية (الترتيب النهائي الصحيح) ---
  return (
    <View style={{ width: size, height: size }}>
      {/* الطبقة السفلية: صورة المستخدم، مقصوصة بواسطة القناع */}
      {/* هذه الطبقة الآن شفافة في كل مكان ما عدا الدائرة الوسطى */}
      <MaskedView
        style={StyleSheet.absoluteFill}
        maskElement={
          // القناع السليم: (معتم على خلفية شفافة)
          <Image
            source={{ uri: border.mask_url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        }
      >
        {/* المحتوى الذي سيتم قصه: صورة المستخدم */}
        {/* ستظهر فقط "داخل" الدائرة المعتمة للقناع */}
        <Image
          source={{ uri: avatarUri || undefined }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      </MaskedView>

      {/* الطبقة العلوية: صورة الإطار الملونة (النهائية) */}
      {/* يجب أن تكون هذه الصورة شفافة من المنتصف */}
      {/* أي "زوائد" هنا ستظهر "فوق" صورة المستخدم المقصوصة */}
      <Image
        source={{ uri: border.image_url }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
    </View>
  );
}
