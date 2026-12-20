import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, HEADER } from "../../theme/layout";

interface Props {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}

/**
 * الهيدر الموحّد للشاشات اللي مش بتستخدم CustomHeader (المتجر، الأحداث،
 * الفرق). نفس مقاسات CustomHeader بالحرف: ٥٢px ارتفاع المحتوى فوق منطقة
 * الأمان، عنوان ٢٠/٢٨ بولد، خط ذهبي رفيع تحت، و١٢px حشو أفقي — فالتبديل بين
 * الشاشات مش بيزحزح العنوان ولا بغيّر لون الشريط.
 */
export default function PageHeader({ title, subtitle, right }: Props) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.bar, { paddingTop: insets.top, height: HEADER.height + insets.top }]}>
      <View style={styles.row}>
        <View style={styles.textBlock}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    bar: {
      backgroundColor: theme.navbar,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.goldHairline,
      justifyContent: "center",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      flex: 1,
    },
    textBlock: { flexShrink: 1 },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 20,
      lineHeight: 28,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11.5,
      lineHeight: 16,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
    },
    right: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  });
