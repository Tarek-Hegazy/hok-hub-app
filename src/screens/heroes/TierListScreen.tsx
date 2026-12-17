import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { RootState } from "../../store/store";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY, APP_FONT } from "../../theme/typography";
import { getTierColor } from "../../theme/tierColors";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { localizedText } from "../../components/heroes/heroData";
import { RADIUS } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";

const TIERS = ["S", "A", "B", "C", "D"];

export default function TierListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<any>();
  const heroes = useSelector((s: RootState) => (s.heroes as any).data ?? []);
  const [lane, setLane] = useState("الكل");
  const LANES = ["الكل", "مقاتل", "قاتل", "ساحر", "قناص", "داعم", "مدافع"];
  useEffect(() => {
    void supabase
      .rpc("increment_section_view", { p_section_key: "tier_list" })
      .then(() => undefined, () => undefined);
  }, []);
  const laneOf = (h: any) => { try { const r = typeof h.role === "string" ? JSON.parse(h.role) : h.role; return (r?.all || [r?.ar]).join(" "); } catch { return ""; } };
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.subtitle}>ترتيب الأبطال حسب قوة الموسم الحالي، ويتحدث مع تحديث بيانات اللعبة.</Text>
      <View style={styles.filters}>
        {LANES.map((l) => (
          <TouchableOpacity key={l} onPress={() => setLane(l)} style={[styles.chip, lane === l && styles.chipActive]}>
            <Text style={[styles.chipText, lane === l && styles.chipTextActive]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {TIERS.map((tier) => {
        const list = (heroes as any[]).filter((h) => (h.tier || "").toUpperCase() === tier && (lane === "الكل" || laneOf(h).includes(lane)));
        if (!list.length) return null;
        return (
          <View key={tier} style={styles.row}>
            <View style={[styles.badge, { backgroundColor: getTierColor(tier, theme) }]}>
              <Text style={styles.badgeText}>{tier}</Text>
            </View>
            <View style={styles.grid}>
              {list.map((h) => (
                <TouchableOpacity key={h.id} style={styles.hero} onPress={() => navigation.navigate("HeroDetail", { heroId: String(h.id) })}>
                  <ImageWithFallback uri={h.image_url} style={styles.img} contentFit="cover" />
                  <Text style={styles.name} numberOfLines={1}>{localizedText(h.name, "")}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
const createStyles = (theme: ThemeColors) => StyleSheet.create({
  container: { padding: 15, paddingBottom: 40, backgroundColor: theme.background, flexGrow: 1 },
  filters: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, paddingBottom: 14 },
  chipActiveLane: {},
  chip: { borderWidth: 1, borderColor: theme.border, borderRadius: RADIUS.pill, paddingHorizontal: 14, minHeight: 36, justifyContent: "center", paddingVertical: 7, backgroundColor: theme.surface },
  chipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  chipText: { fontFamily: APP_FONT.medium, fontSize: 12, color: theme.textSecondary },
  chipTextActive: { color: theme.onPrimary, fontFamily: APP_FONT.bold },
  subtitle: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, writingDirection: "rtl", marginBottom: 15 },
  row: { flexDirection: "row", alignItems: "flex-start", marginBottom: 12, backgroundColor: theme.surface, borderRadius: RADIUS.card, borderWidth: 1, borderColor: theme.border, padding: 10 },
  badge: { width: 40, alignSelf: "stretch", borderRadius: RADIUS.chip, alignItems: "center", justifyContent: "center", marginRight: 10 },
  badgeText: { fontFamily: APP_FONT.bold, fontSize: 18, color: theme.onPrimaryFill },
  grid: { flex: 1, flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  hero: { width: 56, alignItems: "center" },
  img: { width: 52, height: 52, borderRadius: RADIUS.md },
  name: { width: "100%", textAlign: "center", fontSize: 10, fontFamily: APP_FONT.medium, color: theme.textSecondary, marginTop: 3, writingDirection: "rtl" },
});
