// src/screens/admin/AdminEquipmentTranslationsScreen.tsx
//
// «ترجمات ناقصة»: تقرير لكل معدة الوصف العربي بتاعها نازل بالإنجليزي كـfallback،
// عشان الأدمن يفتح سوبابيز ويترجمها بنفسه. المصدر هو عمود العلم
// public.equipment.needs_translation (boolean): true = محتاج ترجمة،
// false = عربي حقيقي أو مفيش وصف أصلًا.
//
// الشاشة قراءة بس — مفيش تعديل ولا كتابة من هنا.

import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { decodeUnicodeEscapes } from "../../components/heroes/heroData";

interface Row {
  id: string;
  name: { ar?: string; en?: string } | null;
  image_url: string | null;
  short_description: string | null;
}

/** نص إنجليزي (fallback) بيتكتب LTR؛ العربي بيفضل RTL زي باقي الشاشات. */
const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

// 42703 = العمود مش موجود في الجدول (لسه الـDDL ما اتشغّلش).
const MISSING_COLUMN = "42703";

export default function AdminEquipmentTranslationsScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("equipment")
      .select("id,name,image_url,short_description")
      .eq("needs_translation", true)
      .order("id", { ascending: true });

    if (queryError) {
      setError(
        queryError.code === MISSING_COLUMN
          ? "عمود needs_translation لسه مش موجود في جدول equipment، فمفيش تقرير يتقرأ."
          : queryError.message,
      );
      return;
    }
    setError(null);
    setRows((data ?? []) as Row[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="ترجمات ناقصة" canGoBack />
      {loading ? (
        <ActivityIndicator color={theme.primary} size="large" style={styles.loader} />
      ) : error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            rows.length > 0 ? (
              <Text style={styles.count}>{`${rows.length} معدة محتاجة ترجمة`}</Text>
            ) : null
          }
          ListEmptyComponent={<Text style={styles.hint}>مفيش معدات محتاجة ترجمة دلوقتي.</Text>}
          renderItem={({ item }) => {
            const nameAr = decodeUnicodeEscapes(item.name?.ar ?? "");
            const nameEn = decodeUnicodeEscapes(item.name?.en ?? "");
            const text = decodeUnicodeEscapes(item.short_description ?? "");
            return (
              <View style={styles.card}>
                <View style={styles.topRow}>
                  <ImageWithFallback uri={item.image_url} style={styles.thumb} />
                  <View style={styles.names}>
                    <Text style={styles.nameAr}>{nameAr}</Text>
                    {nameEn ? <Text style={styles.nameEn}>{nameEn}</Text> : null}
                    <Text style={styles.idText}>{item.id}</Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusText}>محتاج ترجمة</Text>
                  </View>
                </View>

                {text ? (
                  <Text
                    selectable
                    style={[styles.body, !hasArabic(text) && styles.bodyLtr]}
                  >
                    {text}
                  </Text>
                ) : (
                  <Text style={styles.bodyEmpty}>الوصف فاضي في الداتا.</Text>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, paddingTop: SCREEN_TOP_GAP },
    loader: { marginTop: SPACING.xxxl },
    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      gap: SPACING.sm,
    },
    topRow: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    thumb: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    names: { flex: 1, gap: 2 },
    nameAr: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    nameEn: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    idText: {
      ...TYPOGRAPHY.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "ltr",
    },
    statusPill: {
      minHeight: 26,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
    },
    statusText: { ...TYPOGRAPHY.caption, color: theme.goldBright },
    body: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    bodyLtr: { textAlign: "left", writingDirection: "ltr" },
    count: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      marginBottom: SPACING.sm,
    },
    bodyEmpty: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    hint: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: SPACING.xl,
    },
    errorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      margin: SPACING.lg,
      backgroundColor: theme.errorWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
    },
    errorText: { ...TYPOGRAPHY.bodySmall, color: theme.error, textAlign: "right", flex: 1 },
  });
