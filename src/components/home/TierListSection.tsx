import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { RootState } from "../../store/store";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY, APP_FONT } from "../../theme/typography";
import { getTierColor, getTierTextColor } from "../../theme/tierColors";
import ImageWithFallback from "../shared/ImageWithFallback";
import { localizedText } from "../heroes/heroData";

const TIERS = ["S", "A", "B", "C"];

export default function TierListSection() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<any>();
  const heroes = useSelector((s: RootState) => (s.heroes as any).data ?? (s.heroes as any).items ?? []);
  const groups = TIERS.map((tier) => ({
    tier,
    heroes: (heroes as any[]).filter((h) => (h.tier || "").toUpperCase() === tier).slice(0, 12),
  })).filter((g) => g.heroes.length);
  if (!groups.length) return null;
  return (
    <View>
      <Text style={styles.title}>تير ليست موسم 16</Text>
      {groups.map((g) => (
        <View key={g.tier} style={styles.row}>
          <View style={[styles.badge, { backgroundColor: getTierColor(g.tier, theme) }]}>
            <Text style={[styles.badgeText, { color: getTierTextColor(g.tier, theme) }]}>{g.tier}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {g.heroes.map((h) => (
              <TouchableOpacity key={h.id} style={styles.hero} onPress={() => navigation.navigate("HeroDetail", { heroId: String(h.id) })}>
                <ImageWithFallback uri={h.image_url} style={styles.img} contentFit="cover" />
                <Text style={styles.name} numberOfLines={1}>{localizedText(h.name, "")}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}
const createStyles = (theme: ThemeColors) => StyleSheet.create({
  title: { ...TYPOGRAPHY.h4, color: theme.textPrimary, writingDirection: "rtl", marginVertical: 15 },
  row: { flexDirection: "row-reverse", alignItems: "center", marginBottom: 10, backgroundColor: theme.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.border, padding: 8 },
  badge: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  badgeText: { fontFamily: APP_FONT.bold, fontSize: 16 },
  scroll: { flexDirection: "row-reverse", gap: 8 },
  hero: { width: 52, alignItems: "center" },
  img: { width: 48, height: 48, borderRadius: 12 },
  name: { fontSize: 10, fontFamily: APP_FONT.medium, color: theme.textSecondary, marginTop: 3, writingDirection: "rtl" },
});
