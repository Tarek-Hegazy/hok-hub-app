import React from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { RADIUS, SPACING } from "../../theme/layout";

type Props = { variant?: "list" | "grid" | "detail"; rows?: number; columns?: 2 | 3 | 4 };

export default function SkeletonPlaceholder({ variant = "list", rows = 5, columns = 2 }: Props) {
  const { theme } = useTheme();
  const block = (style: object, key: string) => (
    <View key={key} style={[styles.block, { backgroundColor: theme.skeleton }, style]} />
  );

  if (variant === "detail") {
    return (
      <View style={styles.detail} accessibilityLabel="Loading content">
        {block(styles.detailHero, "hero")}
        {block(styles.detailLine, "line-1")}
        {block(styles.detailLineShort, "line-2")}
        {block(styles.detailCard, "card-1")}
        {block(styles.detailCard, "card-2")}
      </View>
    );
  }

  if (variant === "grid") {
    return (
      <View style={styles.grid} accessibilityLabel="Loading content">
        {Array.from({ length: rows }, (_, index) => (
          <View
            key={index}
            style={[
              styles.gridCard,
              {
                width: columns === 2 ? "48%" : columns === 3 ? "31%" : "23%",
                backgroundColor: theme.skeleton,
              },
            ]}
          >
            <View style={[styles.gridImage, { backgroundColor: theme.skeletonHighlight }]} />
            <View style={[styles.gridLine, { backgroundColor: theme.skeletonHighlight }]} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.list} accessibilityLabel="Loading content">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={[styles.listRow, { backgroundColor: theme.skeleton }]}>
          <View style={[styles.listImage, { backgroundColor: theme.skeletonHighlight }]} />
          <View style={styles.listLines}>
            <View style={[styles.line, { backgroundColor: theme.skeletonHighlight }]} />
            <View style={[styles.lineShort, { backgroundColor: theme.skeletonHighlight }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: RADIUS.md },
  list: { padding: SPACING.md, gap: SPACING.sm },
  listRow: {
    minHeight: 76,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: SPACING.md,
  },
  listImage: { width: 52, height: 52, borderRadius: RADIUS.md },
  listLines: { flex: 1, gap: SPACING.sm },
  line: { width: "72%", height: 14, borderRadius: RADIUS.pill },
  lineShort: { width: "48%", height: 11, borderRadius: RADIUS.pill },
  grid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    padding: SPACING.md,
  },
  gridCard: {
    height: 116,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  gridImage: { width: 56, height: 56, borderRadius: RADIUS.pill },
  gridLine: { width: "75%", height: 12, borderRadius: RADIUS.pill },
  detail: { padding: SPACING.md, gap: SPACING.md },
  detailHero: { width: "100%", height: 188, borderRadius: RADIUS.lg },
  detailLine: { width: "70%", height: 18 },
  detailLineShort: { width: "42%", height: 14 },
  detailCard: { width: "100%", height: 112 },
});
