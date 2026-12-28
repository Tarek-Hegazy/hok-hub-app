// src/screens/admin/AdminDataSyncScreen.tsx
//
// «بيانات اللعبة»: حالة آخر سحب من HOK Camp الرسمي + «هل في تغييرات؟» + «سحب إجباري».
//
// السحب الدوري بيشتغل أسبوعيًا من GitHub Actions (Camp → Supabase → التطبيق).
// الشاشة بتنادي admin_request_sync(mode) اللي بيطلب من GitHub يشغّل نفس السحب:
//   mode = check → فحص بس: بيقارن المصدر بالداتابيز ويكتب النتيجة في sync_runs.
//   mode = apply → سحب فعلي.
// الزرارين منفصلين بقصد: الفحص بيكشف التغييرات، والسحب بيتفتح بعده لما يكون
// فيه تغييرات فعلية — الفحص نفسه مابيسحبش ومابيكتبش داتا.
//
// التقدّم بيتقرا من الصف المفتوح في sync_runs (السكربت بيكتب الخطوة الحالية)،
// والإلغاء بينادي admin_cancel_sync() اللي بيلغي تشغيل GitHub نفسه.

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

interface SourceCheck {
  sourceCount?: number;
  dbCountBefore?: number;
  matched?: number;
  added?: number;
  updated?: number;
  unchanged?: number;
  addedNames?: string[];
  renames?: { id?: string; from?: string; to?: string }[];
  attributesFixed?: { id: string; from: string[]; to: string[] }[];
  priceFixed?: { id: string; from?: string; to?: string }[];
  needsTranslation?: string[];
  error?: string;
}

interface CheckDetails {
  hasChanges?: boolean;
  changedRows?: number;
  newHeroes?: { id: string; name: string; role?: string; lane?: string }[];
  removedHeroes?: string[];
  seasonFrom?: string;
  seasonTo?: string;
  seasonName?: string;
  seasonChanged?: boolean;
  numbersChanged?: number;
  sourceHeroCount?: number;
  dbHeroCount?: number;
  sources?: Record<string, SourceCheck>;
  heroBuilds?: { builds?: number; combos?: number; translated?: number; error?: string };
  heroBuildsHokstats?: { rows?: number; heroes?: number; translated?: number };
  translation?: Record<string, { translated?: number; needsTranslation?: number; error?: string }>;
  translationPending?: number;
  progress?: { step?: string; done?: number; total?: number };
  running?: boolean;
  cancelRequested?: boolean;
  runId?: string;
  error?: string;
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
  details: (CheckDetails & { addedNames?: string[]; seasonName?: string; runUrl?: string }) | null;
}

const MODE_LABEL: Record<string, string> = {
  schedule: "سحب أسبوعي تلقائي",
  "force-now": "سحب إجباري من الأدمن",
  check: "فحص تغييرات",
  manual: "سحب يدوي",
};

const SOURCE_LABEL: Record<string, string> = {
  items: "معدات",
  arcana: "أركانا",
  spells: "تعويذات",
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

const elapsedLabel = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return toLatinDigits(m ? `${m} د ${s} ث` : `${s} ث`);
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
  const [progress, setProgress] = useState<{ step?: string; done?: number; total?: number } | null>(
    null,
  );
  const [elapsed, setElapsed] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [load]);

  // عدّاد الزمن: بيبان طول ما فيه تشغيل شغال.
  useEffect(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (!busy) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    tickRef.current = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [busy]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const stopPolling = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  };

  const waitForRun = (previousId: number, mode: "check" | "apply") => {
    stopPolling();
    const startedAt = Date.now();
    pollRef.current = setInterval(async () => {
      const { data } = await supabase
        .from("sync_runs")
        .select(SELECT)
        .order("started_at", { ascending: false })
        .limit(5);
      const rows = (data as SyncRun[] | null) ?? [];
      const open = rows.find((run) => !run.finished_at);
      if (open) setProgress(open.details?.progress ?? null);
      const finished = rows.find((run) => run.finished_at && run.id > previousId);
      const timedOut = Date.now() - startedAt > 45 * 60 * 1000;
      if (!finished && !timedOut) return;

      stopPolling();
      setBusy(null);
      setProgress(null);
      await load();
      if (!finished) {
        setNotice("الطلب اتبعت، بس لسه ما خلصش. اسحب الشاشة لتحت بعد شوية.");
        return;
      }
      if (!finished.ok) {
        setNotice(null);
        return; // الخطأ بيظهر في كارت الخطأ تحت
      }
      if (mode === "check") {
        setNotice(
          finished.details?.hasChanges
            ? "فيه تغييرات — زرار السحب اتفعّل."
            : "مفيش تغييرات — الداتابيز مطابقة للمصدر.",
        );
      } else {
        setNotice(
          `تم السحب${finished.added ? ` — ${toLatinDigits(String(finished.added))} صف جديد` : ""}.`,
        );
      }
    }, 4000);
  };

  const request = async (mode: "check" | "apply") => {
    setBusy(mode);
    setNotice(null);
    setProgress(null);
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

  const cancel = async () => {
    const { data, error: rpcError } = await supabase.rpc("admin_cancel_sync");
    if (rpcError) {
      setNotice(userErrorMessage(rpcError, "تعذر إرسال الإلغاء"));
      return;
    }
    const result = data as { ok: boolean; error?: string } | null;
    if (!result?.ok) {
      setNotice(
        result?.error === "no_running_run"
          ? "مفيش تشغيل شغال دلوقتي — يمكن يكون خلص."
          : result?.error === "missing_token"
            ? "التوكن بتاع GitHub مش متظبط على السيرفر."
            : "الإلغاء ما اتنفذش. جرّب تاني.",
      );
      return;
    }
    setNotice("اتطلب إلغاء التشغيل — بيقف عند أول خطوة جاية.");
  };

  const latest = runs[0] ?? null;
  const openRun = runs.find((run) => !run.finished_at) ?? null;
  const latestApply = runs.find((run) => run.mode !== "check") ?? null;
  // الفحص بقى شامل: جوب الأبطال بيكتب صف check بمصدر camp، وجوب بيانات
  // اللعبة بيكتب صف check بمصدر game_data — الزرار واحد والنتيجة بتتجمع.
  const latestCheck =
    runs.find((run) => run.mode === "check" && run.source === "game_data") ??
    runs.find((run) => run.mode === "check") ??
    null;
  const latestCampCheck = runs.find((run) => run.mode === "check" && run.source === "camp") ?? null;
  const latestDataCheck =
    runs.find((run) => run.mode === "check" && run.source === "game_data") ?? null;
  const checkStamp = (() => {
    const stamps = [latestCampCheck?.started_at, latestDataCheck?.started_at].filter(Boolean) as string[];
    return stamps.length ? stamps.sort().slice(-1)[0] : null;
  })();
  // الفحص لازم يكون أحدث من آخر سحب: بعد سحب ناجح التغييرات اتطبقت خلاص،
  // فبنقفل الزرار لحد فحص جديد.
  const checkIsFresh =
    Boolean(latestCheck) &&
    (!latestApply ||
      new Date(latestCheck?.started_at ?? 0).getTime() >
        new Date(latestApply?.started_at ?? 0).getTime());
  const hasChanges =
    checkIsFresh &&
    (latestCampCheck?.details?.hasChanges === true || latestDataCheck?.details?.hasChanges === true);
  const checkDetails = latestCheck?.details ?? null;
  const runError =
    latest && latest.finished_at && !latest.ok
      ? latest.details?.error || "التشغيل فشل من غير رسالة — راجع سجل GitHub Actions."
      : null;

  const sourceChanges = Object.entries(checkDetails?.sources ?? {}).filter(
    ([, value]) => value && (value.added || value.updated || value.error),
  );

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
                    {MODE_LABEL[latestApply.mode] ?? latestApply.mode} ·{" "}
                    {formatDate(latestApply.started_at)}
                  </Text>
                  <Text style={styles.cardLine}>
                    أبطال في المصدر: {toLatinDigits(String(latestApply.found))} · اتضاف:{" "}
                    {toLatinDigits(String(latestApply.added))} · أخطاء:{" "}
                    {toLatinDigits(String(latestApply.errors))}
                  </Text>
                  {latestApply.details?.addedNames?.length ? (
                    <Text style={styles.cardLine}>
                      الجديد: {latestApply.details.addedNames.join("، ")}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.cardLine,
                      { color: latestApply.ok ? theme.success : theme.error },
                    ]}
                  >
                    {latestApply.ok ? "آخر سحب نجح" : "آخر سحب فيه خطأ"}
                  </Text>
                </>
              ) : (
                <Text style={styles.cardLine}>مفيش سحب متسجل لحد دلوقتي.</Text>
              )}
            </View>

            {runError ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
                <Text style={styles.errorText}>{runError}</Text>
              </View>
            ) : null}

            {busy || openRun ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {busy === "check" ? "بيفحص…" : busy === "apply" ? "بيسحب…" : "تشغيل شغال"}
                </Text>
                <Text style={styles.cardLine}>
                  الخطوة: {progress?.step ?? "بيبدأ"}
                  {progress?.total
                    ? ` · ${toLatinDigits(String(progress.done ?? 0))}/${toLatinDigits(String(progress.total))}`
                    : ""}
                </Text>
                <Text style={styles.cardLine}>الوقت: {elapsedLabel(elapsed)}</Text>
                {openRun?.details?.cancelRequested ? (
                  <Text style={[styles.cardLine, { color: theme.error }]}>
                    اتطلب إلغاء — بيقف عند أول خطوة جاية.
                  </Text>
                ) : null}
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={cancel}
                  activeOpacity={0.85}
                  disabled={Boolean(openRun?.details?.cancelRequested)}
                >
                  <Ionicons name="close-circle-outline" size={16} color={theme.error} />
                  <Text style={styles.cancelText}>إلغاء التشغيل</Text>
                </TouchableOpacity>
              </View>
            ) : null}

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
                    {hasChanges
                      ? `آه، فيه تغييرات${checkDetails.changedRows ? ` (${toLatinDigits(String(checkDetails.changedRows))} صف)` : ""}`
                      : "لأ، الداتابيز مطابقة للمصدر"}
                  </Text>
                  {latestDataCheck ? (
                    <Text style={styles.cardLine}>
                      بيانات اللعبة: جديد{" "}
                      {toLatinDigits(String(
                        Object.values(latestDataCheck.details?.sources ?? {}).reduce(
                          (sum, item) => sum + Number(item?.added ?? 0),
                          0,
                        ),
                      ))}{" "}
                      · اتغيّر{" "}
                      {toLatinDigits(String(
                        Object.values(latestDataCheck.details?.sources ?? {}).reduce(
                          (sum, item) => sum + Number(item?.updated ?? 0),
                          0,
                        ),
                      ))}
                      {latestDataCheck.details?.changedRows
                        ? ` · إجمالي ${toLatinDigits(String(latestDataCheck.details.changedRows))}`
                        : ""}
                    </Text>
                  ) : null}
                  <Text style={styles.cardLine}>
                    آخر فحص: {formatDate(checkStamp ?? latestCheck?.started_at ?? null)}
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
                      أرقام اتغيرت عند {toLatinDigits(String(checkDetails.numbersChanged))} بطل
                    </Text>
                  ) : null}
                  {checkDetails.removedHeroes?.length ? (
                    <Text style={styles.cardLine}>
                      اتشالوا من المصدر: {checkDetails.removedHeroes.join("، ")}
                    </Text>
                  ) : null}
                  {sourceChanges.map(([name, value]) => (
                    <View key={name} style={styles.changeRow}>
                      <Text style={styles.changeTitle}>
                        {SOURCE_LABEL[name] ?? name}: جديد{" "}
                        {toLatinDigits(String(value?.added ?? 0))} · اتغيّر{" "}
                        {toLatinDigits(String(value?.updated ?? 0))} · من غير تغيير{" "}
                        {toLatinDigits(String(value?.unchanged ?? 0))}
                      </Text>
                      {value?.addedNames?.length ? (
                        <Text style={styles.changeDetail}>
                          جديد: {value.addedNames.slice(0, 8).join("، ")}
                        </Text>
                      ) : null}
                      {value?.renames?.length ? (
                        <Text style={styles.changeDetail}>
                          إعادة تسمية:{" "}
                          {value.renames
                            .slice(0, 5)
                            .map((rename) => `${rename.from} ← ${rename.to}`)
                            .join(" · ")}
                        </Text>
                      ) : null}
                      {value?.attributesFixed?.length ? (
                        <Text style={styles.changeDetail}>
                          سمات اتصلحت: {toLatinDigits(String(value.attributesFixed.length))}
                        </Text>
                      ) : null}
                      {value?.priceFixed?.length ? (
                        <Text style={styles.changeDetail}>
                          أسعار اتصلحت: {toLatinDigits(String(value.priceFixed.length))}
                        </Text>
                      ) : null}
                      {value?.error ? (
                        <Text style={[styles.changeDetail, { color: theme.error }]}>
                          المصدر رجّع خطأ: {value.error}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                  {checkDetails.heroBuilds ? (
                    <Text style={styles.cardLine}>
                      بيلدات/كومبوز: {toLatinDigits(String(checkDetails.heroBuilds.builds ?? 0))} ·{" "}
                      {toLatinDigits(String(checkDetails.heroBuilds.combos ?? 0))}
                    </Text>
                  ) : null}
                  {checkDetails.translationPending ? (
                    <Text style={styles.cardLine}>
                      نصوص لسه محتاجة ترجمة:{" "}
                      {toLatinDigits(String(checkDetails.translationPending))}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.cardLine}>لسه ما اتعملش فحص.</Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.buttonSecondary, busy !== null && styles.buttonDisabled]}
              onPress={() => request("check")}
              disabled={busy !== null}
              activeOpacity={0.85}
            >
              {busy === "check" ? (
                <ActivityIndicator color={theme.primary} size="small" />
              ) : (
                <Ionicons name="search-outline" size={18} color={theme.primary} />
              )}
              <Text style={styles.buttonSecondaryText}>فحص شامل (أبطال + بيانات)</Text>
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
                السحب بيتفعّل بعد ما الفحص يقول إن فيه تغييرات فعلية.
              </Text>
            ) : null}

            {notice ? <Text style={styles.notice}>{notice}</Text> : null}

            <Text style={styles.sectionTitle}>آخر العمليات</Text>
            {runs.slice(1).map((run) => (
              <View key={run.id} style={styles.row}>
                <Text style={styles.rowTitle}>{formatDate(run.started_at)}</Text>
                <Text style={styles.rowMeta}>
                  {MODE_LABEL[run.mode] ?? run.mode} · {toLatinDigits(String(run.found))} بطل
                  {run.mode === "check" ? "" : ` · +${toLatinDigits(String(run.added))}`}
                  {run.errors ? ` · ${toLatinDigits(String(run.errors))} خطأ` : ""}
                  {!run.finished_at ? " · شغال" : ""}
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
    changeRow: { gap: 2, paddingTop: 4 },
    changeTitle: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, textAlign: "right" },
    changeDetail: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    cancelButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.xs,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
      backgroundColor: theme.errorWash,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.sm,
      marginTop: SPACING.xs,
    },
    cancelText: { ...TYPOGRAPHY.caption, color: theme.error },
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
