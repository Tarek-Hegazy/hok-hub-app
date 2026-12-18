import React, { useEffect, useState } from "react";
import { Platform, View, StyleSheet, StyleProp, ViewStyle } from "react-native";
import { Image, ImageProps, ImageContentFit } from "expo-image";
import { isInvalidAvatarUrl } from "../../utils/avatar";
import { getCachedImageUri } from "../../lib/imageCache";

const placeholderImage = require("../../assets/images/placeholder.png");

// --- 1. دالة "المترجم" الجديدة ---
const convertResizeModeToContentFit = (
  resizeMode?: ImageProps["resizeMode"],
): ImageContentFit => {
  switch (resizeMode) {
    case "stretch":
      return "fill";
    case "center":
      return "scale-down";
    case "contain":
      return "contain";
    case "cover":
    default:
      return "cover";
  }
};

interface Props extends Omit<ImageProps, "style" | "source"> {
  uri: string | null | undefined;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export default function ImageWithFallback({
  uri,
  style,
  children,
  onError,
  ...props
}: Props) {
  const [hasLoadError, setHasLoadError] = useState(false);

  useEffect(() => {
    setHasLoadError(false);
  }, [uri]);

  // الصورة المتخزنة محليًا بتغلب الرابط: أوفلاين بتظهر من الملف، وأونلاين
  // بتظهر أسرع من غير ما نستنى الشبكة.
  const [cachedUri, setCachedUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setCachedUri(null);
    if (!uri) return () => { alive = false; };
    void getCachedImageUri(uri).then((local) => {
      if (alive && local) setCachedUri(local);
    });
    return () => { alive = false; };
  }, [uri]);

  const resolvedUri = cachedUri ?? uri;
  const source = !isInvalidAvatarUrl(resolvedUri) && !hasLoadError ? { uri: resolvedUri! } : placeholderImage;

  // --- 2. بنستخدم المترجم هنا ---
  const contentFit = convertResizeModeToContentFit(props.resizeMode);

  return (
    <View style={[style, { overflow: "hidden" }]}>
      <Image
        source={source}
        style={styles.image}
        // expo-image's web build can leave its placeholder layer on top of the
        // real image (stuck cross-dissolve), so the fade-in only runs on native.
        placeholder={Platform.OS === "web" ? undefined : placeholderImage}
        cachePolicy="memory-disk"
        transition={Platform.OS === "web" ? 0 : 300}
        onError={(event) => {
          setHasLoadError(true);
          onError?.(event);
        }}
        // --- 3. بنمرر القيمة المترجمة ---
        contentFit={contentFit}
        {...props}
      />
      {children && <View style={StyleSheet.absoluteFill}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    width: "100%",
    height: "100%",
  },
});
