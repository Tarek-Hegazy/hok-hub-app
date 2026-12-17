import React from "react";
import { View, StyleSheet, Text } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";

function B({ style }: { style: object }) {
  const { theme } = useTheme();
  return <View style={[{ backgroundColor: theme.skeletonHighlight, borderRadius: 8 }, style]} />;
}

export function TeamsSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={styles.wrap}>
      <B style={{ height: 42, borderRadius: 12 }} />
      <View style={styles.row}>
        <B style={{ flex: 1, height: 38, borderRadius: 12 }} />
        <B style={{ flex: 1, height: 38, borderRadius: 12 }} />
      </View>
      {Array.from({ length: 2 }).map((_, i) => (
        <View key={i} style={[styles.card, { backgroundColor: theme.skeleton, borderColor: theme.border }]}>
          <View style={styles.row}>
            <B style={{ width: 52, height: 52, borderRadius: 14 }} />
            <View style={{ flex: 1, gap: 8 }}>
              <B style={{ width: "55%", height: 15 }} />
              <B style={{ width: "35%", height: 12 }} />
            </View>
            <B style={{ width: 44, height: 22, borderRadius: 11 }} />
          </View>
          <View style={styles.row}>
            <B style={{ width: 56, height: 24, borderRadius: 12 }} />
            <B style={{ width: 56, height: 24, borderRadius: 12 }} />
            <B style={{ width: 56, height: 24, borderRadius: 12 }} />
          </View>
          <B style={{ height: 38, borderRadius: 12 }} />
        </View>
      ))}
    </View>
  );
}

export function EventsSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={styles.wrap}>
      {Array.from({ length: 1 }).map((_, i) => (
        <View key={i} style={[styles.card, { backgroundColor: theme.skeleton, borderColor: theme.border }]}>
          <B style={{ height: 150, borderRadius: 14 }} />
          <View style={styles.row}>
            <B style={{ width: 38, height: 38, borderRadius: 19 }} />
            <View style={{ flex: 1, gap: 7 }}>
              <B style={{ width: "45%", height: 14 }} />
              <B style={{ width: "30%", height: 11 }} />
            </View>
          </View>
          <B style={{ width: "85%", height: 15 }} />
          <B style={{ width: "65%", height: 13 }} />
        </View>
      ))}
    </View>
  );
}

export function AccountsSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={[styles.wrap, styles.grid]}>
      {Array.from({ length: 2 }).map((_, i) => (
        <View key={i} style={[styles.accountCard, { backgroundColor: theme.skeleton, borderColor: theme.border }]}>
          <B style={{ height: 110, borderRadius: 12 }} />
          <B style={{ width: "80%", height: 14 }} />
          <View style={styles.row}>
            <B style={{ width: 52, height: 20, borderRadius: 10 }} />
            <B style={{ width: 44, height: 20, borderRadius: 10 }} />
          </View>
          <B style={{ width: "50%", height: 16 }} />
        </View>
      ))}
    </View>
  );
}

export function OffersSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={{ paddingTop: 8 }}>
      {Array.from({ length: 2 }).map((_, i) => (
        <View
          key={i}
          style={{
            marginHorizontal: 12,
            marginBottom: 11,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: theme.primary + "33",
            backgroundColor: theme.card,
            overflow: "hidden",
          }}
        >
          <B style={{ height: 148, borderRadius: 0 }} />
          <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 7 }}>
            <B style={{ width: "76%", height: 15 }} />
            <B style={{ width: "48%", height: 13 }} />
            <B style={{ height: 31, borderRadius: 9, marginTop: 2 }} />
            <B style={{ height: 31, borderRadius: 9 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  row: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  card: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 0 },
  accountCard: { width: "48%", borderWidth: 1, borderRadius: 16, padding: 10, gap: 10, marginBottom: 12 },
});

/**
 * Shows a loading label centred over the skeleton. The label is an overlay, so
 * the skeleton keeps the exact position and size of the real cards and the
 * content does not jump when it replaces them.
 */
export function LoadingSkeleton({ label, children }: { label: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      {children}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text
            style={{
              fontFamily: APP_FONT.medium,
              fontSize: 13,
              color: theme.textSecondary,
              backgroundColor: theme.card,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: theme.goldHairline,
            }}
          >
            {label}
          </Text>
        </View>
      </View>
    </View>
  );
}
