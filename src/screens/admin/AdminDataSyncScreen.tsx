// src/screens/admin/AdminDataSyncScreen.tsx
//
// «بيانات اللعبة»: حالة آخر سحب من HOK Camp الرسمي + «هل في تغييرات؟» + «سحب إجباري».
//
// السحب الدوري بيشتغل أسبوعيًا من GitHub Actions (Camp → Supabase → التطبيق).
// الشاشة بتنادي admin_request_sync(mode) اللي بيطلب من GitHub يشغّل نفس السحب:
//   mode = check → فحص بس: بيقارن المصدر بالداتابيز ويكتب النتيجة في sync_runs.
//   mode = apply → سحب فعلي.
// زرار السحب الإجباري مقفول لحد ما الفحص يقول إن فيه تغييرات فعلية.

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
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { userErrorMessage } from "../../lib/userMessages";
import CustomHeader from "../../components/shared/CustomHeader";
import { toLatinDigits } from "../../lib/format";

interface CheckDetails {
  hasChanges?: boolean;
  newHeroes?: { id: string; name: string; role?: string; lane?: string }[];
  removedHeroes?: string[];
  seasonFrom?: string;
  seasonTo?: string;
  seasonName?: string;
  seasonChanged?: boolean;
  numbersChanged?: number;
  sourceHeroCount?: number;
  dbHeroCount?: number;
}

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
  details:
    | (CheckDetails & {
        addedNames?: string[];
        seasonName?: string;
        runUrl?: string;
        error?: string;
      })
    | null;
}

const MODE_LABEL: Record<string, string> = {
  schedule: "سحب أسبوعي تلقائي",
  "force-now": "سحب إجباري من الأدمن",
  check: "فحص تغييرات",
  manual: "سحب يدوي",
};

const formatDate = (value: string | null) => {
  if (!value) return "—";
  return toLatinDigits(
    new Date(value).toLocaleString("ar-EG", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }),
  );
};

const SELECT = "id,started_at,finished_at,mode,source,found,added,pending,errors,ok,details";

export default function AdminDataSyncScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [runs, setRuns] = useState<SyncRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"check" | "apply" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("sync_runs")
      .select(SELECT)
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

  const waitForRun = (previousId: number, mode: "check" | "apply") => {
    if (pollRef.current) clearInterval(pollRef.current);
    const startedAt = Date.now();
    pollRef.current = setInterval(async () => {
      const { data } = await supabase
        .from("sync_runs")
        .select(SELECT)
        .order("started_at", { ascending: false })
        .limit(1);
      const latest = (data as SyncRun[] | null)?.[0];
      const done = latest && latest.id > previousId;
      const timedOut = Date.now() - startedAt > 5 * 60 * 1000;
      if (done || timedOut) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
        setBusy(null);
        await load();
        if (!done) {
          setNotice("الطلب اتبعت، بس لسه ما خلصش. اسحب الشاشة لتحت بعد شوية.");
        } else if (mode === "check") {
          setNotice(
            latest?.details?.hasChanges ? "فيه تغييرات — السحب الإجباري اتفعّل." : "مفيش تغييرات.",
          );
        } else {
          setNotice("تم السحب بنجاح.");
        }
      }
    }, 5000);
  };

  const request = async (mode: "check" | "apply") => {
    setBusy(mode);
    setNotice(null);
    const { data: previous } = await supabase
      .from("sync_runs")
      .select("id")
      .order("started_at", { ascending: false })
      .limit(1);
    const previousId = ((previous as { id: number }[] | null)?.[0]?.id ?? 0) as number;

    const { data, error: rpcError } = await supabase.rpc("admin_request_sync", { p_mode: mode });
    if (rpcError) {
      setBusy(null);
      setNotice(userErrorMessage(rpcError, "تعذر تشغيل الطلب"));
      return;
    }
    const result = data as { ok: boolean; error?: string } | null;
    if (!result?.ok) {
      setBusy(null);
      setNotice(
        result?.error === "missing_token"
          ? "التوكن بتاع GitHub مش متظبط على السيرفر — محتاج يتضاف مرة واحدة."
          : "الطلب ما اتنفذش. جرّب تاني أو راجع إعدادات السيرفر.",
      );
      return;
    }
    setNotice(mode === "check" ? "بيفحص التغييرات…" : "السحب اتبعت لـGitHub وشغّال دلوقتي…");
    waitForRun(previousId, mode);
  };

  const latest = runs[0] ?? null;
  const latestApply = runs.find((run) => run.mode !== "check") ?? null;
  const latestCheck = runs.find((run) => run.mode === "check") ?? null;
  // الفحص لازم يكون أحدث من آخر سحب: بعد سحب ناجح التغييرات اتطبقت خلاص،
  // فبنقفل الزرار لحد فحص جديد.
  const checkIsFresh =
    Boolean(latestCheck) &&
    (!latestApply ||
      new Date(latestCheck?.started_at ?? 0).getTime() >
        new Date(latestApply?.started_at ?? 0).getTime());
  const hasChanges = checkIsFresh && latestCheck?.details?.hasChanges === true;
  const checkDetails = latestCheck?.details ?? null;

  return (
    <View style={styles.container}>
      <CustomHeader title="بيانات اللعبة" subtitle="السحب من المصدر الرسمي" canGoBack />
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
              {latestApply ? (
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
                  <Text
                    style={[styles.cardLine, { color: latest.ok ? theme.success : theme.error }]}
                  >
                    {latest.ok ? "آخر سحب نجح" : "آخر سحب فيه خطأ"}
                  </Text>
                </>
              ) : (
                <Text style={styles.cardLine}>مفيش سحب متسجل لحد دلوقتي.</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>هل في تغييرات؟</Text>
              {checkDetails ? (
                <>
                  <Text
                    style={[
                      styles.cardLine,
                      { color: hasChanges ? theme.success : theme.textSecondary },
                    ]}
                  >
                    {hasChanges ? "آه، فيه تغييرات في المصدر" : "لأ، الداتابيز مطابقة للمصدر"}
                  </Text>
                  <Text style={styles.cardLine}>
                    آخر فحص: {formatDate(latestCheck?.started_at ?? null)}
                    {latestCheck && !checkIsFresh ? " (قديم — افحص تاني)" : ""}
                  </Text>
                  {checkDetails.newHeroes?.length ? (
                    <Text style={styles.cardLine}>
                      أبطال جداد: {checkDetails.newHeroes.map((hero) => hero.name).join("، ")}
                    </Text>
                  ) : null}
                  {checkDetails.seasonChanged ? (
                    <Text style={styles.cardLine}>
                      موسم جديد: {checkDetails.seasonFrom || "؟"} ←{" "}
                      {checkDetails.seasonName || checkDetails.seasonTo}
                    </Text>
                  ) : null}
                  {checkDetails.numbersChanged ? (
                    <Text style={styles.cardLine}>
                      أرقام اتغيرت عند {checkDetails.numbersChanged} بطل
                    </Text>
                  ) : null}
                  {checkDetails.removedHeroes?.length ? (
                    <Text style={styles.cardLine}>
                      اتشالوا من المصدر: {checkDetails.removedHeroes.join("، ")}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.cardLine}>لسه ما اتعملش فحص.</Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.buttonSecondary, busy === "check" && styles.buttonDisabled]}
              onPress={() => request("check")}
              disabled={busy !== null}
              activeOpacity={0.85}
            >
              {busy === "check" ? (
                <ActivityIndicator color={theme.primary} size="small" />
              ) : (
                <Ionicons name="search-outline" size={18} color={theme.primary} />
              )}
              <Text style={styles.buttonSecondaryText}>هل في تغييرات؟</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, (!hasChanges || busy !== null) && styles.buttonDisabled]}
              onPress={() => request("apply")}
              disabled={!hasChanges || busy !== null}
              activeOpacity={0.85}
            >
              {busy === "apply" ? (
                <ActivityIndicator color={theme.background} size="small" />
              ) : (
                <Ionicons name="cloud-download-outline" size={18} color={theme.background} />
              )}
              <Text style={styles.buttonText}>سحب إجباري الآن</Text>
            </TouchableOpacity>
            {!hasChanges ? (
              <Text style={styles.notice}>
                السحب الإجباري بيتفعّل بعد ما الفحص يقول إن فيه تغييرات فعلية.
              </Text>
            ) : null}

            {notice ? <Text style={styles.notice}>{notice}</Text> : null}

            <Text style={styles.sectionTitle}>آخر العمليات</Text>
            {runs.slice(1).map((run) => (
              <View key={run.id} style={styles.row}>
                <Text style={styles.rowTitle}>{formatDate(run.started_at)}</Text>
                <Text style={styles.rowMeta}>
                  {MODE_LABEL[run.mode] ?? run.mode} · {run.found} بطل
                  {run.mode === "check" ? "" : ` · +${run.added}`}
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
    content: { padding: SPACING.lg, gap: SPACING.md, paddingTop: SCREEN_TOP_GAP },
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
    buttonSecondary: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.sm,
      backgroundColor: theme.primarySoft,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.md,
    },
    buttonSecondaryText: { ...TYPOGRAPHY.button, color: theme.primary },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { ...TYPOGRAPHY.button, color: theme.background },
    notice: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "right" },
    sectionTitle: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
      textAlign: "right",
      marginTop: SPACING.md,
    },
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
