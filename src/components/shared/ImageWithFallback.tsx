import React, { useEffect, useState } from "react";
import { Platform, View, StyleSheet, StyleProp, ViewStyle } from "react-native";
import { Image, ImageProps, ImageContentFit } from "expo-image";
import { isInvalidAvatarUrl } from "../../utils/avatar";
import RemoteArtworkImage, { isRemoteArtworkUrl } from "./RemoteArtworkImage";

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

  const source = !isInvalidAvatarUrl(uri) && !hasLoadError ? { uri: uri! } : placeholderImage;

  // --- 2. بنستخدم المترجم هنا ---
  const contentFit = convertResizeModeToContentFit(props.resizeMode);

  if (Platform.OS === "web" && isRemoteArtworkUrl(source === placeholderImage ? null : uri)) {
    return (
      <RemoteArtworkImage
        uri={uri!}
        style={style}
        objectFit={contentFit}
        onError={() => {
          setHasLoadError(true);
          onError?.({} as any);
        }}
      >
        {children}
      </RemoteArtworkImage>
    );
  }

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
