import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";

import CollapsibleSection from "../shared/CollapsibleSection";

import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

type Props = {
  playstyleTips?: {
    ar?: string;
    en?: string;
  };

  pickWhen?: string[];

  avoidWhen?: string[];

  powerSpikes?: string[];

  commonMistakes?: string[];
};
function TipsCard({
  title,
  color,
  children,
}: {
  title: string;
  color: string;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);

  const { theme } = useTheme();

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderWidth: 1,
        borderColor: color,
        borderRadius: 14,
        overflow: "hidden",
        marginBottom: 10,
      }}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setExpanded(!expanded)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 12,
          paddingVertical: 12,
        }}
      >
        <Text
          style={{
            ...TYPOGRAPHY.bigCaption,
            color,
          }}
        >
          {title}
        </Text>

        <Text
          style={{
            color,
            fontSize: 18,
            fontWeight: "700",
          }}
        >
          {expanded ? "−" : "+"}
        </Text>
      </TouchableOpacity>

      {expanded && (
        <View
          style={{
            paddingHorizontal: 12,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderTopColor: theme.separator,
          }}
        >
          {children}
        </View>
      )}
    </View>
  );
}

export default function HeroAdvancedTipsSection({
  playstyleTips,
  pickWhen,
  avoidWhen,
  powerSpikes,
  commonMistakes,
}: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasContent =
    playstyleTips?.ar ||
    pickWhen?.length ||
    avoidWhen?.length ||
    powerSpikes?.length ||
    commonMistakes?.length;

  if (!hasContent) return null;

  return (
    <CollapsibleSection title="نصائح متقدمة">
      <View style={styles.container}>
        {!!playstyleTips?.ar && (
          <TipsCard title="🧠 نصائح اللعب" color="#3B82F6">
            <Text style={styles.longText}>{playstyleTips.ar}</Text>
          </TipsCard>
        )}

        {!!pickWhen?.length && (
          <TipsCard title="✅ اختر البطل عندما" color="#22C55E">
            {pickWhen.map((item, index) => (
              <Text key={index} style={styles.listItem}>
                • {item}
              </Text>
            ))}
          </TipsCard>
        )}

        {!!avoidWhen?.length && (
          <TipsCard title="❌ تجنب البطل عندما" color="#EF4444">
            {avoidWhen.map((item, index) => (
              <Text key={index} style={styles.listItem}>
                • {item}
              </Text>
            ))}
          </TipsCard>
        )}

        {!!powerSpikes?.length && (
          <TipsCard title="⚡ ذروة القوة" color={theme.primary}>
            {powerSpikes.map((item, index) => (
              <Text key={index} style={styles.listItem}>
                • {item}
              </Text>
            ))}
          </TipsCard>
        )}

        {!!commonMistakes?.length && (
          <TipsCard title="⚠️ أخطاء شائعة" color="#F59E0B">
            {commonMistakes.map((item, index) => (
              <Text key={index} style={styles.listItem}>
                • {item}
              </Text>
            ))}
          </TipsCard>
        )}
      </View>
    </CollapsibleSection>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    container: {
      paddingHorizontal: 2,
    },

    longText: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      // textAlign: "right",

      lineHeight: 22,
    },

    listItem: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      // textAlign: "right",

      lineHeight: 22,

      marginBottom: 6,
    },
  });
}
