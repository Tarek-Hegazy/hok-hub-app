import React from "react";
import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
  View,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { decodeUnicodeEscapes } from "./heroData";
import { RADIUS } from "../../theme/layout";

interface Props {
  tiers: string[];
  selectedTier: string | null;
  onSelect: (tier: string | null) => void;
}

export default function TierFilter({ tiers, selectedTier, onSelect }: Props) {
  const { theme } = useTheme();

  return (
    <View style={{ height: 48 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        <TierChip
          label="الكل"
          active={selectedTier === null}
          onPress={() => onSelect(null)}
          theme={theme}
        />

        {tiers.map((tier) => (
          <TierChip
            key={tier}
            label={decodeUnicodeEscapes(tier)}
            active={selectedTier === tier}
            onPress={() => onSelect(tier)}
            theme={theme}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function TierChip({ label, active, onPress, theme }: { label: string; active: boolean; onPress: () => void; theme: ThemeColors }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.primaryFill : theme.surfaceElevated,
          borderColor: active ? theme.primaryFill : theme.border,
        },
      ]}
    >
      <Text
        style={{
          ...TYPOGRAPHY.caption,
          color: active ? theme.onPrimaryFill : theme.textSecondary,
          fontWeight: active ? "700" : "500",
          writingDirection: "rtl",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 2,
    paddingHorizontal: 14,
    gap: 6,
    paddingBottom: 2,
  },

  chip: {
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: RADIUS.pill,
    borderWidth: 1,

    justifyContent: "center",
    alignItems: "center",
  },
});
