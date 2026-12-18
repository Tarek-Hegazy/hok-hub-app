// هوية الأدمن: إطار متوهج حوالين الصورة + ستايل الاسم، للأدمن بس (account_type = ADMIN).
// الإطار ده هو المكان الوحيد اللي بيرسم إطار الأدمن: إطار دهبي متوهج من جوه
// وهالة نار حمرا من برّه. أي شاشة فيها صورة أدمن لازم تعدي من AdminRing هنا،
// مش ترسم إطار بنفسها، عشان الشكل يفضل واحد في كل التطبيق.
import React from "react";
import { StyleSheet, TextStyle, View, ViewStyle } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { getAccountTypeTextColor } from "../../services/accountTypeStyles";

/**
 * نسخة الإطار:
 * "a" = إطار ذهبي رفيع + اسم بلون ذهبي هادي.
 * "b" = إطار بلون التطبيق أسمك شوية مع خلفية سطح + اسم بولد بلون النص الأساسي.
 */
export const ADMIN_IDENTITY_VARIANT: "a" | "b" = "a";

export function isAdminAccount(accountType?: string | null): boolean {
  return String(accountType ?? "").trim().toUpperCase() === "ADMIN";
}

/** #RGB / #RRGGBB → نفس اللون بشفافية، عشان الهالة تطلع خفيفة من غير لون جديد. */
export function withAlpha(color: string, alpha: number): string {
  const value = String(color ?? "").trim();
  const clamp = Math.max(0, Math.min(1, alpha));
  const hex = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i);
  if (!hex) return value;
  const raw = hex[1];
  const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${clamp})`;
}

/**
 * الإطار الدهبي المتوهج (الطبقة الداخلية): إطار دهبي + توهج دهبي حواليه.
 * variant "b" لسه موجود للشاشات اللي بتستخدمه، بس الشكل بقى واحد.
 */
export function getAdminRingStyle(
  theme: ThemeColors,
  variant: "a" | "b" = ADMIN_IDENTITY_VARIANT,
): ViewStyle {
  return {
    borderWidth: variant === "b" ? 2 : 1.5,
    borderColor: theme.primary,
    backgroundColor: "transparent",
    padding: variant === "b" ? 3 : 2.5,
    shadowColor: theme.primary,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  };
}

/** هالة النار الحمرا (الطبقة البرّانية): إطار أحمر خفيف + توهج أحمر واسع. */
export function getAdminHaloStyle(theme: ThemeColors): ViewStyle {
  return {
    borderWidth: 1.5,
    borderColor: withAlpha(theme.error, 0.55),
    backgroundColor: "transparent",
    padding: 2.5,
    shadowColor: theme.error,
    shadowOpacity: 0.72,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  };
}

/** أحمر دموي مقروء على البانر الغامق (4.6:1 على أغمق سكريم). */
export const ADMIN_NAME_ON_IMAGE = "#E0564C";


export function getAdminNameStyle(
  theme: ThemeColors,
  variant: "a" | "b" = ADMIN_IDENTITY_VARIANT,
  /** الاسم واقف على صورة/سكريم، فبياخد ظل عشان يفضل مقروء. */
  onImage = false,
  /** وضع الثيم: اللون بيتغير مع الوضع زي الجدول (light/dark). */
  darkMode = false,
): TextStyle {
  // لون اسم الإدارة من جدول account_type_styles (نفس اللون اللي بيتحفظ في
  // شاشة «ألوان الحسابات»). لو النوع مالوش صف، النص العادي.
  const tableColor = getAccountTypeTextColor("ADMIN", darkMode);
  const color = tableColor ?? theme.textPrimary;
  return {
    color,
    fontFamily: APP_FONT.bold,
    ...(onImage
      ? { textShadowColor: "rgba(0,0,0,0.85)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 }
      : null),
  };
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
  const halo = getAdminHaloStyle(theme);
  const pad = Number(ring.padding ?? 0);
  const haloPad = Number(halo.padding ?? 0);
  return (
    <View
      style={[
        styles.ring,
        halo,
        radius ? { borderRadius: radius + pad * 2 + haloPad * 2 } : null,
        style,
      ]}
    >
      <View style={[styles.ring, ring, radius ? { borderRadius: radius + pad } : null]}>
        {children}
      </View>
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
