import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import ScreenContainer from "./ScreenContainer";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { RADIUS } from "../../theme/layout";
import { TYPOGRAPHY } from "../../theme/typography";

export interface ArabicPageSection {
  title: string;
  body: string;
}

interface Props {
  title: string;
  introduction: string;
  sections: ArabicPageSection[];
}

export default function StaticArabicPage({ title, introduction, sections }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const bottomPadding = useBottomSafeAreaPadding();

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 20 }]}
      >
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.introduction}>{introduction}</Text>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.body}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: { padding: 20, gap: 16 },
    title: { ...TYPOGRAPHY.h2, color: theme.textPrimary, textAlign: "right" },
    introduction: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    section: {
      padding: 16,
      gap: 8,
      borderRadius: RADIUS.md,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    sectionTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
    body: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
