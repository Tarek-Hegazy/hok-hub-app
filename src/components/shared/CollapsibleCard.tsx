import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";

/**
 * كارت بشريط عنوان يتقفل ويتفتح.
 *
 * - مفتوح افتراضيًا، والمستخدم هو اللي بيقفل.
 * - نفس النقطة (العنوان + السهم) بتفتح وتقفل، والكارت المقفول بيقصّر لسطر
 *   العنوان بس — من غير أنيميشن ارتفاع يزحزح اللي تحته.
 * - بيستخدم في محاكي البيلد ومقارنة البيلدات، فالشكل واحد في الشاشتين.
 */
export default function CollapsibleCard({
  title,
  right,
  children,
  defaultOpen = true,
}: {
  title: string;
  /** حاجة تتعرض على شمال سطر العنوان (عدّاد، رقم، …) وبتفضل باينة وهو مقفول. */
  right?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  const hint = open ? "اضغط للقفل" : "اضغط للفتح";

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderWidth: BORDER.hairline,
        borderColor: theme.goldHairline,
        borderRadius: RADIUS.lg,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.md,
        gap: SPACING.sm,
      }}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title} — ${hint}`}
        activeOpacity={0.7}
        onPress={() => setOpen((current) => !current)}
        style={{ flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm }}
      >
        <Text
          style={{
            color: theme.primary,
            fontFamily: APP_FONT.bold,
            fontSize: TYPE.sub,
            textAlign: "right",
            writingDirection: "rtl",
          }}
        >
          {title}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={theme.textMuted} />
        <View style={{ flex: 1 }} />
        {right}
      </TouchableOpacity>
      {open ? <View style={{ gap: SPACING.sm }}>{children}</View> : null}
    </View>
  );
}
