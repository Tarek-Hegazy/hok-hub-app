// src/components/shared/FitText.tsx

import React, { useState } from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

interface Props {
  /** نص الليبل — بيتعرض في سطر واحد دايمًا. */
  label: string;
  /** ستايل النص العادي (نفس اللي كان على Text قبل كده). */
  style?: StyleProp<TextStyle>;
  /** ياخد كل المساحة المتاحة في الصف (flex:1) والمحاذاة تيجي من style.textAlign. */
  fill?: boolean;
  /** أقل تصغير مسموح كنسبة من المقاس الأصلي (افتراضي ٧٨٪). */
  minScale?: number;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * ليبل سطر واحد: بيقيس عرض النص الطبيعي وعرض المساحة المتاحة، ولو النص
 * أطول بيصغّر الخط بالنسبة بينهم بدل ما يلفّ سطرين أو يتقطع.
 *
 * الحساب صح مع أي حجم خط نظام: القياس الطبيعي والقياس المرئي بيتأثروا بنفس
 * النسبة، فالنتيجة نسبة تصغير واحدة. ولو في مساحة كافية مفيش أي تغيير في
 * المقاس — يعني على ٣٦٠dp وما فوق الشكل زي ما هو بالظبط.
 */
export default function FitText({
  label,
  style,
  fill = false,
  minScale = 0.78,
  containerStyle,
  accessibilityLabel,
}: Props) {
  const flat = StyleSheet.flatten(style) || {};
  const baseSize = typeof flat.fontSize === "number" ? flat.fontSize : 13;
  const [boxWidth, setBoxWidth] = useState(0);
  const [naturalWidth, setNaturalWidth] = useState(0);

  const scale =
    boxWidth > 0 && naturalWidth > boxWidth
      ? Math.max(minScale, boxWidth / naturalWidth)
      : 1;
  const fitted =
    scale < 1
      ? {
          fontSize: Math.round(baseSize * scale * 10) / 10,
          ...(typeof flat.lineHeight === "number"
            ? { lineHeight: Math.round(flat.lineHeight * scale) }
            : null),
        }
      : null;

  return (
    <View
      style={[
        fill ? styles.fill : null,
        styles.clip,
        containerStyle,
      ]}
      onLayout={(event) => setBoxWidth(Math.floor(event.nativeEvent.layout.width))}
    >
      {/* نسخة مخفية بنفس الستايل بتقيس عرض النص الطبيعي قبل أي تصغير. */}
      <Text
        style={[style, styles.measure]}
        numberOfLines={1}
        accessible={false}
        onLayout={(event) => setNaturalWidth(Math.floor(event.nativeEvent.layout.width))}
      >
        {label}
      </Text>
      <Text
        style={[style, fitted]}
        numberOfLines={1}
        ellipsizeMode="clip"
        accessibilityLabel={accessibilityLabel}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  // flexShrink عشان الليبل يقدر يضيق عن عرضه الطبيعي في صف مليان، وساعتها
  // بيصغّر الخط بدل ما يلفّ أو يفيض بره الصف.
  clip: { overflow: "hidden", justifyContent: "center", flexShrink: 1 },
  measure: { position: "absolute", left: 0, top: 0, opacity: 0 },
});
