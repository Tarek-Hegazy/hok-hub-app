// تاج الفرقة: شارة صغيرة بجانب اسم اللاعب أو اسم الفريق.
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import FitText from "./FitText";
import { useTheme } from "../../context/ThemeContext";
import { CHIP_COMPACT } from "../../theme/chips";
import { ThemeColors } from "../../theme/theme";

interface Props {
  tag?: string | null;
  compact?: boolean;
}

export default function TeamTagBadge({ tag, compact = false }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme, compact), [theme, compact]);
  const clean = String(tag ?? "").trim();
  if (!clean) return null;
  return (
    <View style={styles.badge} accessibilityLabel={`تاج الفرقة ${clean}`}>
      <FitText label={clean} style={styles.text} minScale={0.6} />
    </View>
  );
}

const createStyles = (theme: ThemeColors, compact: boolean) =>
  StyleSheet.create({
    badge: {
      backgroundColor: theme.primaryFill,
      borderRadius: CHIP_COMPACT.borderRadius,
      paddingHorizontal: CHIP_COMPACT.paddingHorizontal,
      // البادينج مش متماثل بقصد: في سطر الخط الحبر بيلزق فوق وبيسيب فراغ تحته،
      // فالعلوي بياخد الفرق (INK_TOP_BIAS) عشان المسافة بين الحبر والحد العلوي
      // تطلع مساوية للمسافة بينه وبين الحد السفلي بالبكسل (مقاس على ٣٦٠dp).
      paddingTop: CHIP_COMPACT.paddingVertical + (compact ? 3 : 4),
      paddingBottom: CHIP_COMPACT.paddingVertical,
      alignSelf: "center",
    },
    text: {
      fontFamily: CHIP_COMPACT.fontFamily,
      fontSize: compact ? CHIP_COMPACT.fontSize : CHIP_COMPACT.fontSize + 1,
      // سطر بارتفاع الحجم نفسه: بيمنع الفراغ الميت اللي كان تحت الحبر
      // (كان lineHeight ١٢/١٤ على خط ٩/١٠).
      lineHeight: compact ? CHIP_COMPACT.fontSize : CHIP_COMPACT.fontSize + 1,
      // أندرويد بيضيف فراغ فوق الحبر من عنده؛ من غيره القياس بيختلف عن الويب.
      includeFontPadding: false,
      letterSpacing: 0.6,
      color: theme.onPrimaryFill,
      writingDirection: "ltr",
    },
  });
