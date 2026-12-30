// src/components/shared/AppSwitch.tsx
//
// مفتاح تبديل موحّد للتطبيق كله.
//
// react-native-web بيرسم مقبض Material تركواز (#009688) لأنه بيتجاهل
// trackColor/thumbColor (دول خاصين بـRN native) وبيقرا بدالهم
// activeThumbColor/activeTrackColor، والتراك الافتراضي عنده أبيض (#FCFCFC).
// عشان كده بنبعت لكل منصة الخصائص اللي بتفهمها، فالمفتاح يطلع ذهبي على
// الويب والموبايل بنفس الشكل. أي شاشة فيها Switch المفروض تستخدم ده.

import React from "react";
import { Platform, Switch, type SwitchProps } from "react-native";
import { useTheme } from "../../context/ThemeContext";

type Props = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: SwitchProps["accessibilityState"];
  style?: SwitchProps["style"];
};

/** شفافية التراك لما المفتاح مفتوح — نفس النسبة اللي كانت في شاشة الإشعارات. */
const TRACK_ON_ALPHA = "80";

export default function AppSwitch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
  accessibilityState,
  style,
}: Props) {
  const { theme } = useTheme();
  const trackOn = `${theme.primary}${TRACK_ON_ALPHA}`;

  const platformProps =
    Platform.OS === "web"
      ? {
          activeThumbColor: theme.primary,
          activeTrackColor: trackOn,
          thumbColor: theme.textMuted,
          trackColor: theme.border,
        }
      : {
          trackColor: { false: theme.border, true: trackOn },
          thumbColor: value ? theme.primary : theme.surfaceElevated,
          ios_backgroundColor: theme.border,
        };

  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      style={style}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState ?? { checked: value }}
      {...(platformProps as object)}
    />
  );
}
