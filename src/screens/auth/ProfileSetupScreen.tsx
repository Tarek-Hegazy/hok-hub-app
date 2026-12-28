// src/screens/auth/ProfileSetupScreen.tsx
//
// آخر محطة لو صف البروفايل مااتعملش: المستخدم مسجل دخول بس مفيش صف في
// profiles. بدل ما يتحول لزائر من غير ما يفهم، بنقوله إيه اللي حصل ويديه
// زرار «حاول مرة أخرى» وزرار «تسجيل خروج».

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";

interface Props {
  message?: string | null;
  retrying?: boolean;
  onRetry: () => void;
  onSignOut: () => void;
}

export default function ProfileSetupScreen({ message, retrying, onRetry, onSignOut }: Props) {
  const { theme } = useTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Ionicons name="person-circle-outline" size={34} color={theme.primary} />
        <Text style={styles.title}>مش قادرين نجهّز حسابك</Text>
        <Text style={styles.body}>
          سجلت دخول تمام، بس صف البروفايل بتاعك ماتعملش. حاول مرة أخرى، ولو المشكلة كملت ابعت الرسالة
          اللي تحت للإدارة.
        </Text>
        {!!message && <Text style={styles.detail}>{message}</Text>}
        <TouchableOpacity
          style={[styles.primary, retrying && styles.disabled]}
          onPress={onRetry}
          disabled={retrying}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>{retrying ? "جارٍ المحاولة..." : "حاول مرة أخرى"}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.ghost} onPress={onSignOut} accessibilityRole="button">
          <Text style={styles.ghostText}>تسجيل خروج</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: SPACING.xl,
      backgroundColor: theme.background,
    },
    card: {
      width: "100%",
      gap: SPACING.md,
      alignItems: "center",
      padding: SPACING.lg,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    body: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    detail: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "ltr",
    },
    primary: {
      width: "100%",
      minHeight: MIN_TOUCH_TARGET + 4,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    primaryText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    disabled: { opacity: 0.6 },
    ghost: {
      width: "100%",
      minHeight: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    ghostText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
  });
