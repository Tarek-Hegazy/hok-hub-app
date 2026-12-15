import React, { useState } from "react";
import { View, Text, TouchableOpacity, Linking, ScrollView } from "react-native";
import { APP_FONT } from "../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import ImageWithFallback from "../shared/ImageWithFallback";

type Skin = { name_en?: string; name_ar?: string; url?: string };
type Wallpaper = { url?: string; title?: string };

export default function HeroSkinsSection({ hero }: { hero: any }) {
  const { theme } = useTheme();
  const [tab, setTab] = useState<"skins" | "wallpapers">("skins");
  const skins: Skin[] = Array.isArray(hero?.hero_skins) ? hero.hero_skins : [];
  const wallpapers: Wallpaper[] = Array.isArray(hero?.wallpapers) ? hero.wallpapers : [];
  if (!skins.length && !wallpapers.length) return null;
  const items = tab === "skins"
    ? skins.map((s) => ({ url: s.url || "", name: s.name_ar || s.name_en || "" }))
    : wallpapers.map((w) => ({ url: w.url || "", name: w.title || "" }));
  const cardW = 210;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: theme.textPrimary, fontSize: 17, fontFamily: APP_FONT.bold, textAlign: "right", marginBottom: 10 }}>المعرض</Text>
      <View style={{ flexDirection: "row-reverse", gap: 8, marginBottom: 12 }}>
        {([["skins", `الأزياء (${skins.length})`], ["wallpapers", `الخلفيات (${wallpapers.length})`]] as const).map(([key, label]) => (
          <TouchableOpacity key={key} onPress={() => setTab(key)} style={{
            paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, borderWidth: 1,
            borderColor: tab === key ? theme.primary : theme.border,
            backgroundColor: tab === key ? theme.primary : theme.surfaceElevated,
          }}>
            <Text style={{ color: tab === key ? "#111111" : theme.textSecondary, fontFamily: APP_FONT.semibold, fontSize: 13 }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: "row-reverse", gap: 10, paddingBottom: 4 }}>
        {items.filter((i) => i.url).map((item, idx) => (
          <View key={idx} style={{ width: cardW, borderRadius: 14, overflow: "hidden", backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.border }}>
            <ImageWithFallback uri={item.url} style={{ width: "100%", height: cardW * 0.62 }} contentFit="cover" />
            <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, paddingVertical: 8 }}>
              <Text numberOfLines={1} style={{ color: theme.textPrimary, fontSize: 12, fontFamily: APP_FONT.semibold, flex: 1, textAlign: "right" }}>{item.name}</Text>
              <TouchableOpacity onPress={() => Linking.openURL(item.url)} accessibilityLabel="تحميل">
                <Ionicons name="download-outline" size={19} color={theme.primary} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
