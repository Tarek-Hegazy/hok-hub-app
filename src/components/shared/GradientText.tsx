// src/components/shared/GradientText.tsx

import React from "react";
import { Text, StyleProp, TextStyle, ColorValue } from "react-native"; // ١. استيراد ColorValue
import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";

interface Props {
  colors: string[];
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
}

export default function GradientText({ colors, style, ...rest }: Props) {
  if (!colors || colors.length === 0) {
    return <Text style={style} {...rest} />;
  }
  if (colors.length === 1) {
    return <Text style={[style, { color: colors[0] }]} {...rest} />;
  }

  return (
    <MaskedView maskElement={<Text style={style} {...rest} />}>
      <LinearGradient
        // ٢. ✨ هذا هو السطر الوحيد الذي تم تعديله
        colors={colors as [ColorValue, ColorValue, ...ColorValue[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <Text style={[style, { opacity: 0 }]} {...rest} />
      </LinearGradient>
    </MaskedView>
  );
}
