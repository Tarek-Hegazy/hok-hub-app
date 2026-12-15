import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabaseClient";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";
import Toast from "react-native-toast-message";

type Code = { code: string; reward?: string; expires_at?: string };

export default function RedeemCodesSection() {
  const { theme } = useTheme();
  const [codes, setCodes] = useState<Code[]>([]);
  useEffect(() => {
    supabase.from("redeem_codes").select("code,reward,expires_at").order("expires_at", { ascending: true, nullsFirst: false })
      .then(({ data }) => setCodes((data as Code[]) || []));
  }, []);
  if (!codes.length) return null;
  return (
    <View style={{ backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 }}>
      <Text style={{ color: theme.textPrimary, fontSize: 16, fontFamily: APP_FONT.bold, textAlign: "right", marginBottom: 4 }}>أكواد الاسترداد</Text>
      <Text style={{ color: theme.textSecondary, fontSize: 12, fontFamily: APP_FONT.regular, textAlign: "right", marginBottom: 10 }}>
        من اللعبة: القائمة ثم المجتمع ثم CDKEY والصق الكود
      </Text>
      {codes.map((c) => (
        <TouchableOpacity key={c.code} onPress={async () => { await Clipboard.setStringAsync(c.code); Toast.show({ type: "success", text1: "تم نسخ الكود" }); }}
          style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingVertical: 9, borderTopWidth: 1, borderTopColor: theme.border }}>
          <View style={{ flex: 1 }}>
            <Text selectable style={{ color: theme.primary, fontSize: 15, fontFamily: APP_FONT.bold, textAlign: "right" }}>{c.code}</Text>
            {!!c.reward && <Text style={{ color: theme.textSecondary, fontSize: 12, fontFamily: APP_FONT.regular, textAlign: "right" }}>{c.reward}{c.expires_at ? ` • ينتهي ${c.expires_at}` : ""}</Text>}
          </View>
          <Ionicons name="copy-outline" size={19} color={theme.textSecondary} />
        </TouchableOpacity>
      ))}
    </View>
  );
}
