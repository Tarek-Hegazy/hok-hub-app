import React from "react";
import { Text, TextStyle } from "react-native";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { parseSkillDescription } from "./heroData";

interface Props {
  description: unknown;
  style?: TextStyle;
}

export default function SkillDescriptionText({ description, style }: Props) {
  const { theme } = useTheme();
  const segments = parseSkillDescription(description);
  return (
    <Text style={[TYPOGRAPHY.caption, { color: theme.textSecondary, lineHeight: 22 }, style]}>
      {segments.map((segment, index) => (
        <Text key={index} style={segment.color ? { color: segment.color } : undefined}>
          {segment.text}
        </Text>
      ))}
    </Text>
  );
}
