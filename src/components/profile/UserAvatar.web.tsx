// src/components/profile/UserAvatar.web.tsx
// نسخة الويب للمعاينة: نفس منطق UserAvatar.tsx بس من غير MaskedView
// لأنه مش مدعوم على الويب. الصورة دائرية والإطار فوقها.

import React, { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import ImageWithFallback from "../shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { Image } from "expo-image";
import { isInvalidAvatarUrl } from "../../utils/avatar";

const placeholderAvatar = require("../../assets/images/placeholder.png");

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
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  useEffect(() => setAvatarLoadFailed(false), [avatarUri]);
  const avatarSource = !isInvalidAvatarUrl(avatarUri) && !avatarLoadFailed
    ? { uri: avatarUri! }
    : placeholderAvatar;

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

  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={avatarSource}
        style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]}
        contentFit="cover"
        onError={() => setAvatarLoadFailed(true)}
      />
      <Image
        source={{ uri: border.image_url }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
    </View>
  );
}
