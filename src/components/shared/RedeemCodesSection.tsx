import React, { useEffect, useState } from "react";
import { ActivityIndicator, View, Text, TouchableOpacity } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabaseClient";
import { CACHE_KEYS, readCache, saveCache } from "../../lib/offlineCache";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { RADIUS } from "../../theme/layout";
import Toast from "react-native-toast-message";

type Code = { code: string; reward?: string; expires_at?: string };

export default function RedeemCodesSection() {
  const { theme } = useTheme();
  const [codes, setCodes] = useState<Code[]>([]);
  const [loading, setLoading] = useState(true);
  // كاش-فيرست: آخر قايمة ناجحة بتتعرض فورًا والسبينر بيقف أول ما الكاش يوصل،
  // والشبكة بتحدّث في الخلفية. أوفلاين من غير كاش بتبان رسالة واضحة، مش شاشة
  // فاضية ولا سبينر مالوش آخر.
  useEffect(() => {
    void readCache<Code[]>(CACHE_KEYS.redeemCodes)
      .then((cached) => {
        if (cached && cached.length) setCodes((current) => (current.length ? current : cached));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    supabase
      .from("redeem_codes")
      .select("code,reward,expires_at")
      .order("expires_at", { ascending: true, nullsFirst: false })
      .then(({ data }) => {
        const rows = (data as Code[]) || [];
        // فشل الشبكة بيرجّع [] — مش بنمسح بيه اللي جاي من الكاش.
        if (rows.length) {
          setCodes(rows);
          void saveCache(CACHE_KEYS.redeemCodes, rows);
        }
        setLoading(false);
      });
  }, []);
  if (loading) {
    return (
      <View style={{ alignItems: "center", paddingVertical: 24 }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }
  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
        borderWidth: 1,
        borderRadius: RADIUS.lg,
        padding: 14,
        marginBottom: 12,
      }}
    >
      <Text
        style={{
          ...TYPOGRAPHY.caption,
          color: theme.textSecondary,
          textAlign: "right",
          marginBottom: 10,
        }}
      >
        من اللعبة: القائمة ثم المجتمع ثم CDKEY والصق الكود
      </Text>
      {codes.length === 0 ? (
        <Text
          style={{
            ...TYPOGRAPHY.caption,
            color: theme.sectionSubtitle,
            textAlign: "right",
            paddingVertical: 12,
          }}
        >
          مفيش أكواد متاحة دلوقتي — هنضيف الجديد هنا أول ما ينزل.
        </Text>
      ) : (
        codes.map((c) => (
          <TouchableOpacity
            key={c.code}
            onPress={async () => {
              await Clipboard.setStringAsync(c.code);
              Toast.show({ type: "success", text1: "تم نسخ الكود" });
            }}
            style={{
              flexDirection: "row-reverse",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              minHeight: 44,
              paddingVertical: 10,
              borderTopWidth: 1,
              borderTopColor: theme.border,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                selectable
                style={{
                  ...TYPOGRAPHY.body,
                  color: theme.primary,
                  fontFamily: APP_FONT.bold,
                  textAlign: "right",
                }}
              >
                {c.code}
              </Text>
              {!!c.reward && (
                <Text
                  style={{ ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" }}
                >
                  {c.reward}
                </Text>
              )}
              {!!c.expires_at && (
                <View
                  style={{
                    flexDirection: "row-reverse",
                    alignItems: "center",
                    gap: 4,
                    marginTop: 3,
                  }}
                >
                  <Ionicons name="time-outline" size={11} color={theme.textSecondary} />
                  <Text
                    style={{
                      ...TYPOGRAPHY.caption,
                      color: theme.textSecondary,
                      textAlign: "right",
                    }}
                  >
                    ينتهي {c.expires_at}
                  </Text>
                </View>
              )}
            </View>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: RADIUS.chip,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.surfaceElevated,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="copy-outline" size={16} color={theme.primary} />
            </View>
          </TouchableOpacity>
        ))
      )}
    </View>
  );
}
