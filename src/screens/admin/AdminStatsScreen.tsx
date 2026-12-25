import React, { useCallback, useEffect, useState } from "react";
import { userErrorMessage } from "../../lib/userMessages";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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

interface AdminStats {
  registered: number;
  visitors_total: number;
  active_now: number;
  active_users_now: number;
  banned: number;
  new_today: number;
  shop_owners: number;
}

const CARDS: { key: keyof AdminStats; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "registered", label: "حسابات مسجلة", icon: "people-outline" },
  { key: "visitors_total", label: "زوار (أجهزة)", icon: "eye-outline" },
  { key: "active_now", label: "فاتحين الآن", icon: "radio-outline" },
  { key: "active_users_now", label: "مسجلين فاتحين الآن", icon: "person-circle-outline" },
  { key: "new_today", label: "جدد اليوم", icon: "sparkles-outline" },
  { key: "banned", label: "محظورين", icon: "ban-outline" },
  { key: "shop_owners", label: "أصحاب متاجر شحن", icon: "storefront-outline" },
];

export default function AdminStatsScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc("admin_stats");
    if (rpcError) {
      setError(userErrorMessage(rpcError, "تعذر تحميل الإحصائيات"));
      return;
    }
    setError(null);
    setStats(data as AdminStats);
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
      <CustomHeader title="الإحصائيات" subtitle="أرقام التطبيق الحالية" canGoBack />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator color={theme.primary} size="large" style={styles.loader} />
        ) : error ? (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {CARDS.map((card) => (
              <View key={card.key} style={styles.card}>
                <View style={styles.iconWrap}>
                  <Ionicons name={card.icon} size={18} color={theme.primary} />
                </View>
                <Text style={styles.value}>{stats ? (stats[card.key] ?? 0) : 0}</Text>
                <Text style={styles.label}>{card.label}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, paddingTop: SCREEN_TOP_GAP },
    loader: { marginTop: SPACING.xxxl },
    grid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.md },
    card: {
      flexGrow: 1,
      flexBasis: "47%",
      minHeight: 116,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      gap: 4,
      justifyContent: "center",
    },
    iconWrap: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.sm,
      backgroundColor: theme.primarySoft,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "flex-end",
    },
    value: { ...TYPOGRAPHY.h2, color: theme.primary, textAlign: "right" },
    label: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    errorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      backgroundColor: theme.errorWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
    },
    errorText: { ...TYPOGRAPHY.bodySmall, color: theme.error, textAlign: "right", flex: 1 },
  });
