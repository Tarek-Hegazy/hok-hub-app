// src/screens/admin/AdminBlockTypesScreen.tsx
//
// «الأنواع التي يمكن حظرها»: قايمة بأنواع الحساب، وطارق بيفعّل أو يقفل أي نوع.
// الإعداد محفوظ في الداتابيز (blockable_account_types) وبيتحكم في زر الحظر
// وفي القيد على السيرفر — ADMIN وMODERATOR مقفولين افتراضيًا.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import { getAccountTypeDisplayLabel } from "../../constants/communityRoles";

interface TypeRow {
  account_type: string;
  allowed: boolean;
}

const labelFor = (value: string): string => getAccountTypeDisplayLabel(value);

export default function AdminBlockTypesScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [rows, setRows] = useState<TypeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyType, setBusyType] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc("admin_blockable_types");
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setError(null);
    setRows((data ?? []) as TypeRow[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const toggle = async (row: TypeRow, next: boolean) => {
    setBusyType(row.account_type);
    const { error: rpcError } = await supabase.rpc("admin_set_blockable_type", {
      p_type: row.account_type,
      p_allowed: next,
    });
    setBusyType(null);
    if (rpcError) {
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: rpcError.message });
      return;
    }
    setRows((prev) =>
      prev.map((item) =>
        item.account_type === row.account_type ? { ...item, allowed: next } : item,
      ),
    );
    Toast.show({
      type: "success",
      text1: next ? "أصبح الحظر متاحًا" : "الحظر غير متاح",
      text2: labelFor(row.account_type),
    });
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="الأنواع التي يمكن حظرها" />
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.hint}>
          إذا كان النوع مقفولًا، فلا يظهر زر الحظر لهذا الحساب، ويرفض السيرفر أي محاولة حظر له.
        </Text>
        {loading ? (
          <ActivityIndicator style={{ marginTop: SPACING.lg }} color={theme.primary} />
        ) : error ? (
          <Text style={styles.error}>تعذر التحميل: {error}</Text>
        ) : (
          rows.map((row) => (
            <View key={row.account_type} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.typeName}>{labelFor(row.account_type)}</Text>
                <Text style={styles.typeKey}>{row.account_type}</Text>
              </View>
              {busyType === row.account_type ? (
                <ActivityIndicator color={theme.primary} />
              ) : (
                <Switch
                  value={row.allowed}
                  onValueChange={(next) => void toggle(row, next)}
                  trackColor={{ true: theme.primary, false: theme.border }}
                  thumbColor={row.allowed ? theme.onPrimaryFill : undefined}
                />
              )}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    body: { padding: SPACING.md, gap: 10 },
    hint: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right", marginBottom: 4 },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.surface,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
      gap: 12,
    },
    rowText: { flex: 1, alignItems: "flex-end", gap: 2 },
    typeName: { ...TYPOGRAPHY.body, color: theme.textPrimary },
    typeKey: { ...TYPOGRAPHY.caption, color: theme.textMuted },
    error: {
      ...TYPOGRAPHY.caption,
      color: theme.error,
      textAlign: "center",
      marginTop: SPACING.md,
    },
  });
