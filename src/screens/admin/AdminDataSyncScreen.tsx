// src/screens/admin/AdminDataSyncScreen.tsx
//
// «بيانات اللعبة»: حالة آخر سحب من HOK Camp الرسمي + زرار «سحب إجباري الآن».
//
// السحب الدوري بيشتغل أسبوعيًا من GitHub Actions (Camp → Supabase → التطبيق)،
// والزرار هنا بينادي دالة admin_request_sync اللي بتطلب من GitHub تشغّل نفس
// السحب فورًا. بعد الطلب الشاشة بتستنى صف جديد في sync_runs وتعرض نتيجته:
// كام بطل اتسحب، إيه الجديد، وإيه اللي فشل.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { userErrorMessage } from "../../lib/userMessages";
import CustomHeader from "../../components/shared/CustomHeader";

interface SyncRun {
  id: number;
  started_at: string;
  finished_at: string | null;
  mode: string;
  source: string;
  found: number;
  added: number;
  pending: number;
  errors: number;
  ok: boolean;
  details: {
    addedNames?: string[];
    seasonId?: string;
    seasonName?: string;
    runUrl?: string;
    error?: string;
  } | null;
}

const MODE_LABEL: Record<string, string> = {
  schedule: "سحب أسبوعي تلقائي",
  "force-now": "سحب إجباري من الأدمن",
  manual: "سحب يدوي",
};

const formatDate = (value: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return date.toLocaleString("ar-EG", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function AdminDataSyncScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [runs, setRuns] = useState<SyncRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("sync_runs")
      .select("id,started_at,finished_at,mode,source,found,added,pending,errors,ok,details")
      .order("started_at", { ascending: false })
      .limit(10);
    if (loadError) {
      setError(userErrorMessage(loadError, "تعذر تحميل سجل السحب"));
      return;
    }
    setError(null);
    setRuns((data as SyncRun[]) ?? []);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const waitForRun = (previousId: number) => {
    if (pollRef.current) clearInterval(pollRef.current);
    const startedAt = Date.now();
    pollRef.current = setInterval(async () => {
      const { data } = await supabase
        .from("sync_runs")
        .select("id,started_at,finished_at,mode,source,found,added,pending,errors,ok,details")
        .order("started_at", { ascending: false })
        .limit(1);
      const latest = (data as SyncRun[] | null)?.[0];
      const done = latest && latest.id > previousId;
      const timedOut = Date.now() - startedAt > 5 * 60 * 1000;
      if (done || timedOut) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
        setRequesting(false);
        await load();
        setNotice(done ? null : "السحب اتطلب، بس لسه ما خلصش. اسحب الشاشة لتحت بعد شوية.");
      }
    }, 5000);
  };

  const forceSync = async () => {
    setRequesting(true);
    setNotice(null);
    const { data: previous } = await supabase
      .from("sync_runs")
      .select("id")
      .order("started_at", { ascending: false })
      .limit(1);
    const previousId = ((previous as { id: number }[] | null)?.[0]?.id ?? 0) as number;

    const { data, error: rpcError } = await supabase.rpc("admin_request_sync");
    if (rpcError) {
      setRequesting(false);
      setNotice(userErrorMessage(rpcError, "تعذر تشغيل السحب"));
      return;
    }
    const result = data as { ok: boolean; error?: string } | null;
    if (!result?.ok) {
      setRequesting(false);
      setNotice(
        result?.error === "missing_token"
          ? "التوكن بتاع GitHub مش متظبط على السيرفر — محتاج يتضاف مرة واحدة."
          : "طلب السحب ما اتنفذش. جرّب تاني أو راجع إعدادات السيرفر.",
      );
      return;
    }
    setNotice("السحب اتبعت لـGitHub وشغّال دلوقتي…");
    waitForRun(previousId);
  };

  const latest = runs[0] ?? null;

  return (
    <View style={styles.container}>
      <CustomHeader title="بيانات اللعبة" subtitle="السحب من HOK Camp الرسمي" canGoBack />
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
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>آخر سحب</Text>
              {latest ? (
                <>
                  <Text style={styles.cardLine}>
                    {MODE_LABEL[latest.mode] ?? latest.mode} · {formatDate(latest.started_at)}
                  </Text>
                  <Text style={styles.cardLine}>
                    أبطال في المصدر: {latest.found} · اتضاف: {latest.added} · أخطاء: {latest.errors}
                  </Text>
                  {latest.details?.addedNames?.length ? (
                    <Text style={styles.cardLine}>
                      الجديد: {latest.details.addedNames.join("، ")}
                    </Text>
                  ) : null}
                  {latest.details?.seasonName ? (
                    <Text style={styles.cardLine}>الموسم في المصدر: {latest.details.seasonName}</Text>
                  ) : null}
                  <Text style={[styles.cardLine, { color: latest.ok ? theme.success : theme.error }]}>
                    {latest.ok ? "آخر سحب نجح" : "آخر سحب فيه خطأ"}
                  </Text>
                </>
              ) : (
                <Text style={styles.cardLine}>مفيش سحب متسجل لحد دلوقتي.</Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.button, requesting && styles.buttonDisabled]}
              onPress={forceSync}
              disabled={requesting}
              activeOpacity={0.85}
            >
              {requesting ? (
                <ActivityIndicator color={theme.background} size="small" />
              ) : (
                <Ionicons name="cloud-download-outline" size={18} color={theme.background} />
              )}
              <Text style={styles.buttonText}>
                {requesting ? "جاري السحب…" : "سحب إجباري الآن"}
              </Text>
            </TouchableOpacity>

            {notice ? <Text style={styles.notice}>{notice}</Text> : null}

            <Text style={styles.sectionTitle}>آخر العمليات</Text>
            {runs.slice(1).map((run) => (
              <View key={run.id} style={styles.row}>
                <Text style={styles.rowTitle}>{formatDate(run.started_at)}</Text>
                <Text style={styles.rowMeta}>
                  {MODE_LABEL[run.mode] ?? run.mode} · {run.found} بطل · +{run.added}
                  {run.errors ? ` · ${run.errors} خطأ` : ""}
                </Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md },
    loader: { marginTop: SPACING.xxxl },
    card: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      padding: SPACING.md,
      gap: 6,
    },
    cardTitle: { ...TYPOGRAPHY.h3, color: theme.primary, textAlign: "right" },
    cardLine: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "right" },
    button: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.sm,
      backgroundColor: theme.primary,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.md,
    },
    buttonDisabled: { opacity: 0.7 },
    buttonText: { ...TYPOGRAPHY.button, color: theme.background },
    notice: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "right" },
    sectionTitle: { ...TYPOGRAPHY.h3, color: theme.textPrimary, textAlign: "right", marginTop: SPACING.md },
    row: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.md,
      padding: SPACING.sm,
      gap: 2,
    },
    rowTitle: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, textAlign: "right" },
    rowMeta: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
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
