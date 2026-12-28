// شاشة «المحظورين» جوه إعدادات الحساب (مش شاشة مستقلة).
// بتعرض المحظورين بالاسم ونوع الحساب، وكل واحد جنبه زر «إرجاع» بضغطة.
// متاحة للمستخدم المسجل بس، لأنها جوه الإعدادات أصلاً.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import CustomHeader from "../../components/shared/CustomHeader";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { getAccountTypeDisplayLabel } from "../../constants/communityRoles";
import { fetchBlockedUsers, unblock, type BlockedUser } from "../../services/blocks";
import { userErrorMessage } from "../../lib/userMessages";

export default function BlockedUsersScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await fetchBlockedUsers());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUnblock = async (row: BlockedUser) => {
    setBusyId(row.blocked_id);
    const error = await unblock(row.blocked_id);
    setBusyId(null);
    if (error) {
      Toast.show({ type: "error", text1: "تعذّر استرجاعه", text2: userErrorMessage(error) });
      return;
    }
    setRows((current) => current.filter((item) => item.blocked_id !== row.blocked_id));
    Toast.show({ type: "success", text1: "اتشال من المحظورين" });
  };

  return (
    <View style={styles.screen}>
      <CustomHeader title="المحظورين" subtitle="الأعضاء الذين حظرتهم" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.hint}>
          المحظور مبيظهرش عندك منشوراته ولا رسايله في شات الفريق، وميقدرش يبعتلك رسالة خاصة أو ينضم
          لفريق إنت مديره. تقدر ترجّعه في أي وقت من هنا.
        </Text>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={theme.primary} />
            <Text style={styles.loadingText}>بيحمّل المحظورين...</Text>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="shield-checkmark-outline" size={28} color={theme.textSecondary} />
            <Text style={styles.emptyTitle}>مفيش حد محظور</Text>
            <Text style={styles.emptySub}>لو حظرت أي عضو هيظهر هنا وتقدر ترجّعه وقت ما تحب.</Text>
          </View>
        ) : (
          rows.map((row) => (
            <View key={row.blocked_id} style={styles.row}>
              <View style={styles.rowInfo}>
                <Text style={styles.name} numberOfLines={1}>
                  {row.username || "عضو"}
                </Text>
                <Text style={styles.meta}>{getAccountTypeDisplayLabel(row.account_type)}</Text>
              </View>
              <TouchableOpacity
                style={[styles.unblockButton, busyId === row.blocked_id && styles.busy]}
                onPress={() => void handleUnblock(row)}
                disabled={busyId === row.blocked_id}
                accessibilityRole="button"
                accessibilityLabel={`إرجاع ${row.username ?? "العضو"}`}
              >
                <Text style={styles.unblockText}>
                  {busyId === row.blocked_id ? "..." : "إرجاع"}
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.md, gap: SPACING.sm, paddingTop: SCREEN_TOP_GAP },
    hint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: "right",
      marginBottom: SPACING.xs,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
    },
    rowInfo: { flex: 1, gap: 2 },
    name: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
    },
    meta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
    },
    unblockButton: {
      minHeight: 36,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      alignItems: "center",
      justifyContent: "center",
    },
    busy: { opacity: 0.6 },
    unblockText: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, color: theme.primary },
    loadingWrap: { alignItems: "center", gap: SPACING.sm, paddingVertical: SPACING.xl },
    loadingText: { fontFamily: APP_FONT.regular, fontSize: TYPE.label, color: theme.textSecondary },
    emptyWrap: {
      alignItems: "center",
      gap: SPACING.xs,
      paddingVertical: SPACING.xl,
      paddingHorizontal: SPACING.md,
    },
    emptyTitle: { fontFamily: APP_FONT.bold, fontSize: TYPE.sub, color: theme.textPrimary },
    emptySub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: "center",
    },
    minTouch: { minHeight: MIN_TOUCH_TARGET },
  });
