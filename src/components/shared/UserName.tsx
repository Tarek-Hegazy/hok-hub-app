// src/components/shared/UserName.tsx
//
// الاسم المعروض لأي مستخدم في التطبيق. ده المكان الوحيد اللي بيحدد لون الاسم،
// واللون بييجي من جدول account_type_styles (عبر getAccountTypeNameColors) زي
// أي سطح تاني، فمفيش شاشة بتكتب لون اسم بإيديها.
//
// surface:
//   "page"  = الاسم واقف على خلفية الصفحة، فاللون يتبع ثيم الشاشة الحالي.
//   "image" = الاسم واقف على صورة أو سكريم غامق، فبناخد نسخة الدارك من الجدول
//             في الثيمين لأن اللي ورا الاسم غامق في الحالتين.

import React from "react";
import { StyleProp, Text, TextStyle } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";
import {
  getAccessibleNameColors,
  getAccountTypeNameColors,
  getCommunityAccountType,
} from "../../constants/communityRoles";
import useAccountTypeStyles from "../../hooks/useAccountTypeStyles";
import GradientText from "./GradientText";

export type UserNameSurface = "page" | "image";

interface Props {
  name?: string | null;
  accountType?: string | null;
  surface?: UserNameSurface;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
  bold?: boolean;
}

export default function UserName({
  name,
  accountType,
  surface = "page",
  style,
  numberOfLines = 1,
  adjustsFontSizeToFit,
  minimumFontScale,
  bold,
}: Props) {
  const { theme, mode } = useTheme();
  useAccountTypeStyles();

  if (!name) return null;

  const communityType = getCommunityAccountType(accountType);
  const onImage = surface === "image";
  const fallbackNameColor = onImage ? theme.onImage : theme.textPrimary;
  // أي لون اسم جاي من الجدول بيرجع للنص العادي لو فشل 4.5 على الخلفية اللي واقف عليها.
  // اسم الأدمن كان بيطلع أحمر من جدول account_type_styles، وده بيبان كأنه خطأ
  // أو تحذير في نص عادي. الهوية الذهبية هي لون التطبيق، فبنستخدمها للأدمن مهما
  // كان اللون المخزّن في الجدول (باقي الأنواع زي ما هي من الجدول).
  // اسم الإدارة على الصور: primary في اللايت بنّي غامق (#815820) وبيغرق على
  // السكريم الغامق، فبناخد توكن الصور الذهبي في الوضعين.
  const adminColor = onImage && mode === "light" ? theme.onImageGold : theme.primary;
  const colors =
    communityType === "ADMIN"
      ? [adminColor]
      : communityType
        ? getAccessibleNameColors(
            getAccountTypeNameColors(communityType, onImage ? true : mode === "dark"),
            onImage ? theme.inkOnLight : theme.background,
            fallbackNameColor,
          )
        : [fallbackNameColor];

  const textStyle: StyleProp<TextStyle> = [
    style,
    { color: colors[0] },
    bold ? { fontFamily: APP_FONT.bold } : null,
  ];

  if (colors.length > 1) {
    return (
      <GradientText
        colors={colors}
        style={textStyle}
        numberOfLines={numberOfLines}
        adjustsFontSizeToFit={adjustsFontSizeToFit}
        minimumFontScale={minimumFontScale}
      >
        {name}
      </GradientText>
    );
  }

  return (
    <Text
      style={textStyle}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      minimumFontScale={minimumFontScale}
    >
      {name}
    </Text>
  );
}
