// هوية الأدمن: إطار حوالين الصورة + ستايل الاسم، للأدمن بس (account_type = ADMIN).
// فيه نسختين شكل. النسخة الشغالة بتتحدد من ADMIN_IDENTITY_VARIANT في الملف ده بس.
import React from "react";
import { StyleSheet, TextStyle, View, ViewStyle } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

/**
 * نسخة الإطار:
 * "a" = إطار ذهبي رفيع + اسم بلون ذهبي هادي.
 * "b" = إطار بلون التطبيق أسمك شوية مع خلفية سطح + اسم بولد بلون النص الأساسي.
 */
export const ADMIN_IDENTITY_VARIANT: "a" | "b" = "a";

export function isAdminAccount(accountType?: string | null): boolean {
  return String(accountType ?? "").trim().toUpperCase() === "ADMIN";
}

export function getAdminRingStyle(
  theme: ThemeColors,
  variant: "a" | "b" = ADMIN_IDENTITY_VARIANT,
): ViewStyle {
  if (variant === "b") {
    return {
      borderWidth: 2,
      borderColor: theme.primary,
      backgroundColor: theme.surfaceElevated,
      padding: 3,
    };
  }
  return {
    borderWidth: 1,
    borderColor: theme.goldRim,
    backgroundColor: "transparent",
    padding: 3,
  };
}

export function getAdminNameStyle(
  theme: ThemeColors,
  variant: "a" | "b" = ADMIN_IDENTITY_VARIANT,
  /** الاسم واقف على صورة/سكريم، فلازم يفضل أبيض زي باقي الأسماء هناك. */
  onImage = false,
): TextStyle {
  if (variant === "b") {
    return {
      color: onImage ? theme.onImage : theme.textPrimary,
      fontFamily: APP_FONT.bold,
    };
  }
  return { color: theme.primary, fontFamily: APP_FONT.bold };
}

interface AdminRingProps {
  accountType?: string | null;
  /** نصف قطر المحتوى اللي جوه الإطار، عشان الإطار يطلع دايرة مقاسها صح. */
  radius?: number;
  variant?: "a" | "b";
  style?: ViewStyle;
  children: React.ReactNode;
}

/** بيلفّ الصورة بإطار الأدمن. لو المستخدم مش أدمن بيرجّع الصورة زي ما هي. */
export default function AdminRing({
  accountType,
  radius,
  variant = ADMIN_IDENTITY_VARIANT,
  style,
  children,
}: AdminRingProps) {
  const { theme } = useTheme();
  if (!isAdminAccount(accountType)) return <>{children}</>;
  const ring = getAdminRingStyle(theme, variant);
  const pad = Number(ring.padding ?? 0);
  return (
    <View
      style={[
        styles.ring,
        ring,
        radius ? { borderRadius: radius + pad } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
});
