import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";

import CollapsibleSection from "../shared/CollapsibleSection";

import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { getHeroTextList } from "./heroData";
import { RADIUS, BORDER } from "../../theme/layout";
import { APP_FONT } from "../../theme/typography";

type Props = {
  playstyleTips?: unknown;

  pickWhen?: unknown;

  avoidWhen?: unknown;

  powerSpikes?: unknown;

  commonMistakes?: unknown;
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
        borderWidth: BORDER.hairline,
        borderColor: color,
        borderRadius: RADIUS.card,
        overflow: "hidden",
        marginBottom: 10,
      }}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setExpanded(!expanded)}
        style={{
          // row-reverse: عنوان الكارت على اليمين (مع نصه) وعلامة +/− على الشمال.
          flexDirection: "row-reverse",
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
            textAlign: "right",
            writingDirection: "rtl",
            flexShrink: 1,
          }}
        >
          {title}
        </Text>

        <Text
          style={{
            color,
            fontSize: 18,
            fontFamily: APP_FONT.bold,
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

  // نصائح متقدمة بقت قسم واحد في تاب «أسلوب اللعب» بس، وبتجمع الخمس
  // مجموعات. السطور المتكررة بينهم بتتشال مرة واحدة (نفس النص بعد تنظيف
  // المسافات) — اتحاد مش تقاطع، فمفيش محتوى بيضيع.
  const seen = new Set<string>();
  const dedupe = (lines: string[]) =>
    lines.filter((line) => {
      const key = line.replace(/\s+/g, " ").trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const tips = dedupe(getHeroTextList(playstyleTips));
  const picks = dedupe(getHeroTextList(pickWhen));
  const avoids = dedupe(getHeroTextList(avoidWhen));
  const spikes = dedupe(getHeroTextList(powerSpikes));
  const mistakes = dedupe(getHeroTextList(commonMistakes));
  const hasContent =
    tips.length || picks.length || avoids.length || spikes.length || mistakes.length;

  if (!hasContent) return null;

  return (
    <CollapsibleSection title="نصائح متقدمة">
      <View style={styles.container}>
        {!!tips.length && (
          <TipsCard title="🧠 نصائح اللعب" color={theme.info}>
            <Text style={styles.longText}>{tips.join("\n")}</Text>
          </TipsCard>
        )}

        {!!picks.length && (
          <TipsCard title="✅ اختر البطل عندما" color={theme.success}>
            {picks.map((item, index) => (
              <Text key={index} style={styles.listItem}>
                • {item}
              </Text>
            ))}
          </TipsCard>
        )}

        {!!avoids.length && (
          <TipsCard title="❌ تجنب البطل عندما" color={theme.error}>
            {avoids.map((item, index) => (
              <Text key={index} style={styles.listItem}>
                • {item}
              </Text>
            ))}
          </TipsCard>
        )}

        {!!spikes.length && (
          <TipsCard title="⚡ ذروة القوة" color={theme.primary}>
            {spikes.map((item, index) => (
              <Text key={index} style={styles.listItem}>
                • {item}
              </Text>
            ))}
          </TipsCard>
        )}

        {!!mistakes.length && (
          <TipsCard title="⚠️ أخطاء شائعة" color={theme.warning}>
            {mistakes.map((item, index) => (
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

      // نصوص نصائح اللعب: عربي في تطبيق RTL، فلازم يمين.
      textAlign: "right",
      writingDirection: "rtl",

      lineHeight: 22,
    },

    listItem: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      // نقاط «اختر البطل عندما / تجنب / ذروة القوة / أخطاء شائعة».
      textAlign: "right",
      writingDirection: "rtl",

      lineHeight: 22,

      marginBottom: 6,
    },
  });
}
