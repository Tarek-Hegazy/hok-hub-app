import React from "react";
import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
  View,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";

interface Props {
  tiers: string[];
  selectedTier: string | null;
  onSelect: (tier: string | null) => void;
}

export default function TierFilter({ tiers, selectedTier, onSelect }: Props) {
  const { theme } = useTheme();

  return (
    <View style={{ height: 50 }}>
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
            label={tier}
            active={selectedTier === tier}
            onPress={() => onSelect(tier)}
            theme={theme}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function TierChip({ label, active, onPress, theme }: any) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.primary : theme.surfaceElevated,

          borderColor: active ? theme.primary : theme.border,
        },
      ]}
    >
      <Text
        style={{
          ...TYPOGRAPHY.caption,
          color: active ? "#fff" : theme.textSecondary,
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 6,
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 12,
  },

  chip: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,

    justifyContent: "center",
    alignItems: "center",
  },
});
