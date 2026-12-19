// src/components/shared/LegalPageScreen.tsx
//
// شاشة داخل التطبيق بتفتح صفحة قانونية منشورة على الموقع (/privacy/ أو
// /terms/) بدل ما تكرر النص. لو المتصفح/النظام رفض يفتح، بنعرض اللينك نفسه
// وزرار يفتحه تاني بدل ما الشاشة تفضل فاضية.

import React, { useCallback, useEffect, useState } from "react";
import { Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "./ScreenContainer";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";

interface Props {
  title: string;
  url: string;
}

export default function LegalPageScreen({ title, url }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [failed, setFailed] = useState(false);

  const open = useCallback(async () => {
    try {
      await Linking.openURL(url);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [url]);

  useEffect(() => {
    void open();
  }, [open]);

  return (
    <ScreenContainer>
      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>
          الصفحة منشورة على موقع التطبيق، وبتتفتح في المتصفح عشان تفضل نسخة واحدة محدّثة.
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => void open()}
          accessibilityRole="button"
        >
          <Ionicons name="open-outline" size={15} color={theme.onPrimaryFill} />
          <Text style={styles.buttonText}>افتح الصفحة</Text>
        </TouchableOpacity>
        {failed ? <Text style={styles.url}>{url}</Text> : null}
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: { padding: SPACING.lg, gap: SPACING.md },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 16,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    body: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      lineHeight: 21,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    button: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET + 4,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    buttonText: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    url: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textMuted,
      writingDirection: "ltr",
      textAlign: "center",
    },
  });
