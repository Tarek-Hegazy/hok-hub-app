import React, { useState } from "react";
import { View, Text, TouchableOpacity, Linking, ScrollView, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";
import ImageWithFallback from "../shared/ImageWithFallback";

type Skin = { name_en?: string; name_ar?: string; url?: string };
type Wallpaper = { url?: string; title?: string };

export default function HeroSkinsSection({ hero }: { hero: any }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"skins" | "wallpapers">("skins");
  const [selected, setSelected] = useState<{ url: string; name: string } | null>(null);
  const skins: Skin[] = Array.isArray(hero?.hero_skins) ? hero.hero_skins : [];
  const wallpapers: Wallpaper[] = Array.isArray(hero?.wallpapers) ? hero.wallpapers : [];
  if (!skins.length && !wallpapers.length) return null;
  const items = (tab === "skins"
    ? skins.map((s) => ({ url: s.url || "", name: s.name_ar || s.name_en || "" }))
    : wallpapers.map((w) => ({ url: w.url || "", name: w.title || "" }))).filter((i) => i.url);
  return (
    <View style={{ marginBottom: 14, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, padding: 12 }}>
      <TouchableOpacity onPress={() => setOpen(!open)} style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: theme.textPrimary, fontSize: 16, fontFamily: APP_FONT.bold }}>الأزياء والخلفيات</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={theme.primary} />
      </TouchableOpacity>
      {open && (
        <View style={{ marginTop: 12 }}>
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
            {items.map((item, idx) => (
              <TouchableOpacity key={idx} onPress={() => setSelected(item)} style={{ width: 210, borderRadius: 14, overflow: "hidden", backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.border }}>
                <ImageWithFallback uri={item.url} style={{ width: "100%", height: 130 }} contentFit="cover" />
                <Text numberOfLines={1} style={{ color: theme.textPrimary, fontSize: 12, fontFamily: APP_FONT.semibold, textAlign: "right", paddingHorizontal: 10, paddingVertical: 8 }}>{item.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <Modal visible={!!selected} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center", padding: 16 }}>
          <TouchableOpacity onPress={() => setSelected(null)} style={{ position: "absolute", top: 48, left: 16, zIndex: 2, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          {selected && <ImageWithFallback uri={selected.url} style={{ width: "100%", height: "62%", borderRadius: 16 }} contentFit="contain" />}
          <Text style={{ color: "#FFFFFF", fontSize: 16, fontFamily: APP_FONT.bold, textAlign: "center", marginTop: 14 }}>{selected?.name}</Text>
          <TouchableOpacity onPress={() => selected && Linking.openURL(selected.url)} style={{ marginTop: 14, alignSelf: "center", flexDirection: "row-reverse", gap: 8, alignItems: "center", backgroundColor: theme.primary, paddingHorizontal: 22, paddingVertical: 11, borderRadius: 999 }}>
            <Ionicons name="download-outline" size={19} color="#111111" />
            <Text style={{ color: "#111111", fontFamily: APP_FONT.bold, fontSize: 14 }}>تحميل</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}
