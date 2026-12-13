// src/components/shared/GradientText.web.tsx
// نسخة الويب للمعاينة: MaskedView مش مدعوم على الويب، فبنعرض النص بلون ثابت.
// نسخة الموبايل الأصلية في GradientText.tsx من غير أي تغيير.

import React from "react";
import { Text, StyleProp, TextStyle } from "react-native";

interface Props {
  colors: string[];
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
}

export default function GradientText({ colors, style, ...rest }: Props) {
  if (colors && colors.length > 1) {
    const gradientStyle = {
      backgroundImage: `linear-gradient(90deg, ${colors.join(", ")})`,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
    } as unknown as TextStyle;
    return <Text style={[style, gradientStyle]} {...rest} />;
  }
  const color = colors && colors.length > 0 ? colors[0] : undefined;
  return <Text style={[style, color ? { color } : null]} {...rest} />;
}
