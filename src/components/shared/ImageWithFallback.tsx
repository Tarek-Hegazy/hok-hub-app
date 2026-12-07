import React from "react";
import { View, StyleSheet, StyleProp, ViewStyle } from "react-native";
import { Image, ImageProps, ImageContentFit } from "expo-image";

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
  ...props
}: Props) {
  const source = uri ? { uri } : placeholderImage;

  // --- 2. بنستخدم المترجم هنا ---
  const contentFit = convertResizeModeToContentFit(props.resizeMode);

  return (
    <View style={style}>
      <Image
        source={source}
        style={styles.image}
        placeholder={placeholderImage}
        cachePolicy="memory-disk"
        transition={300}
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
