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
import { TYPOGRAPHY, APP_FONT } from "../../theme/typography";
import { decodeUnicodeEscapes } from "./heroData";
import { BORDER, RADIUS } from "../../theme/layout";

interface Props {
  tiers: string[];
  selectedTier: string | null;
  onSelect: (tier: string | null) => void;
}

export default function TierFilter({ tiers, selectedTier, onSelect }: Props) {
  const { theme } = useTheme();

  return (
    <View style={{ height: 32 }}>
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
          wide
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

function TierChip({ label, active, onPress, theme, wide }: { label: string; active: boolean; onPress: () => void; theme: ThemeColors; wide?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={4}
      style={[
        styles.chip,
        wide ? styles.chipWide : null,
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
          fontFamily: APP_FONT.bold,
          fontSize: 11.5,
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
    marginTop: 0,
    // الصف اللي برّه هو اللي بيمسك المارجن، فالشرائح بتبدأ من حافته بالظبط.
    paddingHorizontal: 0,
    gap: 6,
    paddingBottom: 0,
    // الويب بيرصّ محتوى السكرول من الشمال مهما كان RTL، فبنكتب الاتجاه صريح
    // عشان «الكل» تبقى أول شيب على اليمين.
    flexGrow: 1,
    flexDirection: "row",
    direction: "rtl",
  },

  chip: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.chip,
    borderWidth: BORDER.hairline,
    justifyContent: "center",
    alignItems: "center",
  },

  chipWide: {
    width: undefined,
    paddingHorizontal: 10,
  },
});
