import { formatDateTime } from "../../lib/format";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import CustomHeader from "../../components/shared/CustomHeader";
import ConfirmationModal from "../../components/shared/ConfirmationModal";
import UserName from "../../components/shared/UserName";
import { AccountTypeOption, fetchAccountTypes } from "../../services/permissions";

interface AdminUser {
  id: string;
  username: string;
  email: string | null;
  account_type: string | null;
  is_admin: boolean;
  is_banned: boolean;
  created_at: string | null;
  last_seen_at: string | null;
}

const RECENT_LIMIT = 10;
const SEARCH_LIMIT = 50;

const ACCOUNT_TYPES = [
  "USER",
  "MODERATOR",
  "SHOP_OWNER",
  "STREAMER",
  "CONTENT_CREATOR",
  "ADMIN",
] as const;

const MUTE_DAYS = [1, 3, 7, 30, 0] as const;

const MUTE_LABELS: Record<number, string> = {
  1: "ميوت يوم واحد",
  3: "ميوت 3 أيام",
  7: "ميوت 7 أيام",
  30: "ميوت 30 يومًا",
  0: "فك الميوت",
};

export default function AdminUsersScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [banTarget, setBanTarget] = useState<AdminUser | null>(null);
  // أنواع الحسابات من الداتابيز، فأي نوع جديد بيتضاف من شاشة الصلاحيات بيبان هنا.
  const [accountTypes, setAccountTypes] = useState<AccountTypeOption[]>([]);
  const requestId = useRef(0);

  const load = useCallback(async (query: string) => {
    const current = ++requestId.current;
    const trimmed = query.trim();
    const { data, error: rpcError } = await supabase.rpc("admin_list_users", {
      p_search: trimmed,
      p_limit: trimmed ? SEARCH_LIMIT : RECENT_LIMIT,
      p_offset: 0,
    });
    if (current !== requestId.current) return;
    if (rpcError) {
      setError(rpcError.message);
      setUsers([]);
      return;
    }
    setError(null);
    setUsers((data ?? []) as AdminUser[]);
  }, []);

  useEffect(() => {
    load("").finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    fetchAccountTypes()
      .then(setAccountTypes)
      .catch(() => setAccountTypes([]));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      load(search).catch((e) => Toast.show({ type: "error", text1: "خطأ", text2: e?.message }));
    }, 400);
    return () => clearTimeout(timer);
  }, [search, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(search);
    setRefreshing(false);
  };

  const setRole = async (user: AdminUser, type: string) => {
    const { error: rpcError } = await supabase.rpc("admin_set_account_type", {
      p_user_id: user.id,
      p_type: type,
    });
    if (rpcError) {
      Toast.show({ type: "error", text1: "خطأ", text2: rpcError.message });
      return;
    }
    setUsers((current) =>
      current.map((row) =>
        row.id === user.id ? { ...row, account_type: type, is_admin: type === "ADMIN" } : row,
      ),
    );
    Toast.show({ type: "success", text1: "تم تغيير الدور", text2: type });
  };

  const setMute = async (user: AdminUser, days: number) => {
    const { error: rpcError } = await supabase.rpc("admin_mute_user_days", {
      p_user_id: user.id,
      p_days: days,
    });
    if (rpcError) {
      Toast.show({ type: "error", text1: "خطأ", text2: rpcError.message });
      return;
    }
    Toast.show({
      type: "success",
      text1: days === 0 ? "تم فك الميوت" : MUTE_LABELS[days],
      text2: user.username,
    });
  };

  const toggleBan = async () => {
    if (!banTarget) return;
    const target = banTarget;
    setBanTarget(null);
    const { error: rpcError } = await supabase.rpc("admin_set_banned", {
      p_user_id: target.id,
      p_banned: !target.is_banned,
    });
    if (rpcError) {
      Toast.show({ type: "error", text1: "خطأ", text2: rpcError.message });
      return;
    }
    setUsers((current) =>
      current.map((row) => (row.id === target.id ? { ...row, is_banned: !row.is_banned } : row)),
    );
    Toast.show({
      type: "success",
      text1: target.is_banned ? "تم فك الحظر" : "تم الحظر",
      text2: target.username,
    });
  };

  const searching = search.trim().length > 0;

  return (
    <View style={styles.container}>
      <CustomHeader
        title="إدارة المستخدمين"
        subtitle={searching ? `نتائج البحث (${users.length})` : "آخر 10 مستخدمين"}
        canGoBack
      />
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={theme.textMuted} />
        <TextInput
          style={styles.search}
          placeholder="ابحث بالاسم أو الإيميل أو الـ ID"
          placeholderTextColor={theme.textMuted}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searching ? (
          <TouchableOpacity
            onPress={() => setSearch("")}
            accessibilityRole="button"
            accessibilityLabel="مسح البحث"
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator color={theme.primary} size="large" style={styles.loader} />
      ) : error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          data={users}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <Text style={styles.hint}>
              {searching ? "لا يوجد مستخدم مطابق." : "لا يوجد مستخدمون بعد."}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.top}>
                <View style={styles.info}>
                  <View style={styles.nameRow}>
                    <UserName
                      name={item.username}
                      accountType={item.account_type}
                      style={styles.username}
                    />
                    {item.is_admin ? (
                      <Ionicons name="shield-checkmark" size={14} color={theme.primary} />
                    ) : null}
                    {item.is_banned ? <Ionicons name="ban" size={14} color={theme.error} /> : null}
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>
                    {item.email ?? "-"}
                  </Text>
                  <Text style={styles.meta}>
                    {item.account_type ?? "USER"}
                    {item.last_seen_at ? ` · آخر ظهور ${formatDateTime(item.last_seen_at)}` : ""}
                  </Text>
                </View>
                {!item.is_admin ? (
                  <TouchableOpacity
                    style={[styles.banButton, item.is_banned ? styles.unban : styles.ban]}
                    accessibilityRole="button"
                    onPress={() => setBanTarget(item)}
                  >
                    <Text style={[styles.banText, item.is_banned && styles.unbanText]}>
                      {item.is_banned ? "فك الحظر" : "حظر"}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={styles.chipRow}>
                {(accountTypes.length
                  ? accountTypes
                  : ACCOUNT_TYPES.map((value) => ({ value, label: value, labelEn: null }))
                ).map((type) => {
                  const active = (item.account_type ?? "USER") === type.value;
                  return (
                    <TouchableOpacity
                      key={type.value}
                      accessibilityRole="button"
                      onPress={() => void setRole(item, type.value)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {type.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={styles.chipRow}>
                {MUTE_DAYS.map((days) => (
                  <TouchableOpacity
                    key={days}
                    accessibilityRole="button"
                    onPress={() => void setMute(item, days)}
                    style={[styles.chip, styles.muteChip]}
                  >
                    <Text style={styles.chipText}>{MUTE_LABELS[days]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        />
      )}
      <ConfirmationModal
        visible={!!banTarget}
        title={banTarget?.is_banned ? "فك الحظر" : "حظر مستخدم"}
        message={
          banTarget?.is_banned
            ? `فك حظر ${banTarget?.username}؟`
            : `حظر ${banTarget?.username}؟ لن يتمكن من المتابعة في التطبيق.`
        }
        confirmText={banTarget?.is_banned ? "فك الحظر" : "حظر"}
        cancelText="إلغاء"
        onConfirm={toggleBan}
        onCancel={() => setBanTarget(null)}
      />
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    searchWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      marginHorizontal: SPACING.lg,
      marginTop: SPACING.md,
      paddingHorizontal: SPACING.md,
      minHeight: 48,
      backgroundColor: theme.inputBackground,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.md,
    },
    search: {
      flex: 1,
      color: theme.textPrimary,
      textAlign: "right",
      ...TYPOGRAPHY.body,
    },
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
    top: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.md },
    info: { flex: 1, alignItems: "flex-end", gap: 2 },
    nameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    username: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    meta: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    chipRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 },
    chip: {
      minHeight: 36,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: { backgroundColor: theme.selectedFill, borderColor: theme.primaryFill },
    muteChip: { backgroundColor: theme.surface },
    chipText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    chipTextActive: { color: theme.onSelectedFill },
    banButton: {
      borderRadius: RADIUS.md,
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.md,
      alignItems: "center",
      justifyContent: "center",
    },
    ban: { backgroundColor: theme.error },
    unban: { backgroundColor: theme.success },
    banText: { ...TYPOGRAPHY.bodySmall, color: theme.onError },
    unbanText: { color: theme.onSuccess },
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
