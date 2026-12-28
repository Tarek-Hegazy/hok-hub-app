import React, { useEffect, useState } from "react";
import { ActivityIndicator, View, Text, TouchableOpacity } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabaseClient";
import { CACHE_KEYS } from "../../lib/offlineCache";
import { readVersionedCache, refreshVersionedCache } from "../../lib/datasetVersion";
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
  // كاش-فيرست بإصدار: الكاش بيتعرض فورًا، وبنضرب على السيرفر بس عشان نسأل
  // عن البصمة. لو الأكواد اتغيّرت (كود جديد، كود انتهى، تعديل) بننزّل القايمة
  // الجديدة كاملة وبنستبدل القديمة — عشان مانعرضش كود ميت بعد ما اتشال.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const cached = await readVersionedCache<Code>(CACHE_KEYS.redeemCodes);
      if (!alive) return;
      if (cached?.rows.length) setCodes(cached.rows);
      setLoading(false);
      const result = await refreshVersionedCache<Code>({
        key: CACHE_KEYS.redeemCodes,
        table: "redeem_codes",
        fetchRows: async () => {
          const { data } = await supabase
            .from("redeem_codes")
            .select("code,reward,expires_at")
            .order("expires_at", { ascending: true, nullsFirst: false });
          // فشل الشبكة بيرجّع [] — مش بنمسح بيه اللي جاي من الكاش.
          return (data as Code[]) || [];
        },
      });
      if (!alive || !result.changed) return;
      setCodes(result.rows);
    })();
    return () => {
      alive = false;
    };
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
          لا توجد أكواد متاحة الآن — سنضيف الجديد هنا بمجرد نزوله.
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
