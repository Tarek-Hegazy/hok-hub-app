// src/components/profile/UserAvatar.tsx

import React, { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import ImageWithFallback from "../shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { Image } from "expo-image";
import MaskedView from "@react-native-masked-view/masked-view";
import { isInvalidAvatarUrl } from "../../utils/avatar";

const placeholderAvatar = require("../../assets/images/placeholder.png");

interface Props {
  avatarUri: string | null | undefined;
  border: {
    image_url: string | null | undefined;
    mask_url: string | null | undefined;
  } | null;
  size: number;
  /** إطار الصورة الداخلي. بيتقفل لما يكون فيه إطار برّه الصورة عشان ميبقاش فيه بوردرين. */
  showBorder?: boolean;
}

export default function UserAvatar({ avatarUri, border, size, showBorder = true }: Props) {
  const { theme } = useTheme();
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  useEffect(() => setAvatarLoadFailed(false), [avatarUri]);
  const avatarSource = !isInvalidAvatarUrl(avatarUri) && !avatarLoadFailed
    ? { uri: avatarUri! }
    : placeholderAvatar;

  // الحالة الافتراضية (سليمة)
  if (!border || !border.image_url || !border.mask_url) {
    return (
      <ImageWithFallback
        uri={avatarUri}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: "hidden",
          borderWidth: showBorder ? 2 : 0,
          borderColor: theme.primary,
        }}
      />
    );
  }

  // --- الحالة الاحترافية (الترتيب النهائي الصحيح) ---
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }}>
      {/* الطبقة السفلية: صورة المستخدم، مقصوصة بواسطة القناع */}
      {/* هذه الطبقة الآن شفافة في كل مكان ما عدا الدائرة الوسطى */}
      <MaskedView
        style={[StyleSheet.absoluteFill, styles.circularClip]}
        maskElement={
          // القناع السليم: (معتم على خلفية شفافة)
          <Image
            source={{ uri: border.mask_url }}
            style={[StyleSheet.absoluteFill, styles.circularClip]}
            contentFit="cover"
          />
        }
      >
        {/* المحتوى الذي سيتم قصه: صورة المستخدم */}
        {/* ستظهر فقط "داخل" الدائرة المعتمة للقناع */}
        <Image
          source={avatarSource}
          style={[StyleSheet.absoluteFill, styles.circularClip]}
          contentFit="cover"
          onError={() => setAvatarLoadFailed(true)}
        />
      </MaskedView>

      {/* الطبقة العلوية: صورة الإطار الملونة (النهائية) */}
      {/* يجب أن تكون هذه الصورة شفافة من المنتصف */}
      {/* أي "زوائد" هنا ستظهر "فوق" صورة المستخدم المقصوصة */}
      <Image
        source={{ uri: border.image_url }}
        style={[StyleSheet.absoluteFill, styles.circularClip]}
        contentFit="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  circularClip: { borderRadius: 9999, overflow: "hidden" },
});
