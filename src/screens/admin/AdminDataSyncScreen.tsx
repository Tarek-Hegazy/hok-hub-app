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
  pruneCandidates?: Array<{
    id?: string;
    type?: string;
    name?: string;
    nameAr?: string;
    reason?: string;
    lastSeen?: string;
    duplicateOf?: string;
  }>;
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

const GITHUB_STATUS_LABEL: Record<string, string> = {
  queued: "في الطابور",
  in_progress: "قيد التنفيذ الآن",
  waiting: "مستني",
  requested: "اتطلب",
  pending: "مستني",
  completed: "انتهى",
  none: "لا يوجد تشغيل",
};

function cancelFailureMessage(httpStatus?: number, message?: string): string {
  if (httpStatus === 403) return "فشل الإلغاء: توكن GitHub لا يملك صلاحية Actions (403).";
  if (httpStatus === 404) return "فشل الإلغاء: التشغيل غير موجود على GitHub (404).";
  if (httpStatus === 409) return "فشل الإلغاء: التشغيل انتهى بالفعل (409).";
  const suffix = httpStatus ? ` (${httpStatus})` : "";
  return `فشل الإلغاء${suffix}${message ? `: ${message.slice(0, 120)}` : ""}.`;
}

const PRUNE_TYPE_LABEL: Record<string, string> = {
  equipment: "معدة",
  arcana: "أركانا",
  spell: "تعويذة",
};

const PRUNE_REASON_LABEL: Record<string, string> = {
  missing_from_source: "غايب عن المصدر",
  removed_from_camp: "اتشال من Camp",
  duplicate: "مكرر",
};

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

// التاريخ كنص واحد بصيغة واحدة في الشاشة كلها: الشهر بالاسم والسنة معاه.
// الأرقام المقسومة بـ/ أو - كانت بتتقلب في الـRTL (29/12 تظهر 12/29)،
// وكانت من غير سنة، وكان في صيغة ISO تانية بتظهر 24-12-2026.
const formatDate = (value: string | null) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return toLatinDigits(
    parsed
      .toLocaleString("ar-EG", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
      .replace("،", " ·"),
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
  // حالة التشغيل الحقيقية من GitHub نفسه (مش من صف sync_runs اللي السكربت
  // بيكتبه). بتتقرأ بنداءين: واحد بيحط طلب القراءة على طابور pg_net، والتاني
  // بنفس requestId بيقرا الرد.
  const [liveRun, setLiveRun] = useState<{
    runId?: string;
    status?: string;
    conclusion?: string;
    htmlUrl?: string;
  } | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [pruneSelected, setPruneSelected] = useState<Record<string, true>>({});
  const [pruneDismissed, setPruneDismissed] = useState<Record<string, true>>({});
  const [pruneBusy, setPruneBusy] = useState(false);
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
    tickRef.current = setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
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
        setNotice("تم إرسال الطلب، لكنه لم ينتهِ بعد. اسحب الشاشة للأسفل بعد قليل.");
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
            : "لا توجد تغييرات — قاعدة البيانات مطابقة للمصدر.",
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
          ? "توكن GitHub غير مهيأ على السيرفر — يحتاج إلى إضافته مرة واحدة."
          : "لم يُنفَّذ الطلب. أعد المحاولة أو راجع إعدادات السيرفر.",
      );
      return;
    }
    setNotice(
      mode === "check" ? "جارٍ فحص التغييرات…" : "تم إرسال السحب إلى GitHub وهو قيد التنفيذ الآن…",
    );
    waitForRun(previousId, mode);
  };

  // قراءة الحالة الحقيقية من GitHub كل ٦ ثواني طول ما الشاشة مفتوحة.
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const poll = async () => {
      try {
        const { data: queued } = await supabase.rpc("admin_sync_run_status", {
          p_request_id: null,
        });
        const requestId = (queued as { requestId?: number } | null)?.requestId;
        if (requestId) {
          await new Promise((resolve) => setTimeout(resolve, 1600));
          const { data } = await supabase.rpc("admin_sync_run_status", {
            p_request_id: requestId,
          });
          const parsed = data as {
            ok?: boolean;
            pending?: boolean;
            runId?: string;
            status?: string;
            conclusion?: string;
            htmlUrl?: string;
          } | null;
          if (alive && parsed?.ok && !parsed.pending) {
            setLiveRun({
              runId: parsed.runId ?? undefined,
              status: parsed.status ?? undefined,
              conclusion: parsed.conclusion ?? undefined,
              htmlUrl: parsed.htmlUrl ?? undefined,
            });
          }
        }
      } catch {
        // فشل قراءة الحالة مايوقفش الشاشة.
      }
      if (alive) timer = setTimeout(poll, 6000);
    };
    void poll();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const cancel = async () => {
    const runId = liveRun?.runId ?? null;
    if (!runId) {
      setNotice("لا أجد رقم التشغيل على GitHub — انتظر لحظة وأعد المحاولة.");
      return;
    }
    if (cancelBusy) return;
    setCancelBusy(true);
    try {
      const { data: queued, error: queueError } = await supabase.rpc("admin_cancel_sync", {
        p_run_id: runId,
        p_request_id: null,
      });
      if (queueError) {
        setNotice(userErrorMessage(queueError, "تعذر إرسال الإلغاء"));
        return;
      }
      const requestId = (queued as { requestId?: number } | null)?.requestId;
      if (!requestId) {
        setNotice("الإلغاء مااتبعش لـGitHub. جرّب تاني.");
        return;
      }
      // pg_net مش فوري: بنقرا رد GitHub في نداء تاني بعد مهلة قصيرة.
      await new Promise((resolve) => setTimeout(resolve, 1800));
      const { data: result, error: resultError } = await supabase.rpc("admin_cancel_sync", {
        p_run_id: runId,
        p_request_id: requestId,
      });
      if (resultError) {
        setNotice(userErrorMessage(resultError, "تعذر قراءة رد GitHub"));
        return;
      }
      const outcome = result as {
        ok?: boolean;
        accepted?: boolean;
        httpStatus?: number;
        message?: string;
      } | null;
      if (!outcome?.ok) {
        setNotice(cancelFailureMessage(outcome?.httpStatus, outcome?.message));
        return;
      }
      setNotice("GitHub قبل الإلغاء — بتأكد الحالة…");
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const { data: queuedStatus } = await supabase.rpc("admin_sync_run_status", {
          p_request_id: null,
        });
        const statusRequest = (queuedStatus as { requestId?: number } | null)?.requestId;
        if (!statusRequest) break;
        await new Promise((resolve) => setTimeout(resolve, 1600));
        const { data: statusData } = await supabase.rpc("admin_sync_run_status", {
          p_request_id: statusRequest,
        });
        const parsed = statusData as {
          ok?: boolean;
          pending?: boolean;
          status?: string;
          conclusion?: string;
        } | null;
        if (parsed?.ok && !parsed.pending) {
          setLiveRun((current) => ({
            ...(current ?? {}),
            status: parsed.status,
            conclusion: parsed.conclusion,
          }));
          if (parsed.conclusion === "cancelled") {
            setNotice("اتلغى التشغيل — GitHub أكد الحالة cancelled.");
            return;
          }
          if (parsed.status === "completed") {
            setNotice(`انتهى التشغيل قبل الإلغاء (${parsed.conclusion || "بدون نتيجة"}).`);
            return;
          }
        }
      }
      setNotice("تم إرسال الإلغاء إلى GitHub وهو قيد التنفيذ — ستتحدث الحالة تلقائيًا.");
    } finally {
      setCancelBusy(false);
    }
  };

  const pruneCandidates = (() => {
    const withList = runs.find((run) => (run.details?.pruneCandidates?.length ?? 0) > 0);
    const list = withList?.details?.pruneCandidates ?? [];
    return list.filter((row) => row?.id && !pruneDismissed[row.id]);
  })();
  const pruneApprovedIds = pruneCandidates
    .filter((row) => row.id && pruneSelected[row.id])
    .map((row) => String(row.id));

  const approvePrune = async () => {
    if (!pruneApprovedIds.length || pruneBusy) return;
    setPruneBusy(true);
    try {
      const { data: queued, error: queueError } = await supabase.rpc("admin_request_prune", {
        p_ids: pruneApprovedIds,
        p_reason: "approved",
      });
      if (queueError) {
        setNotice(userErrorMessage(queueError, "تعذر إرسال المسح"));
        return;
      }
      const requestId = (queued as { requestId?: number; ok?: boolean } | null)?.requestId;
      if (!requestId) {
        setNotice("المسح مااتبعش لـGitHub. جرّب تاني.");
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1800));
      const { data: result } = await supabase.rpc("admin_prune_result", {
        p_request_id: requestId,
      });
      const parsed = result as { ok?: boolean; pending?: boolean; httpStatus?: number } | null;
      if (parsed?.ok && !parsed?.pending) {
        setNotice(`اتبع مسح ${toLatinDigits(String(pruneApprovedIds.length))} صف — GitHub قبله.`);
        setPruneSelected({});
      } else if (parsed?.pending) {
        setNotice("المسح اتبعت لـGitHub، بيتأكد — راجع السجل بعد شوية.");
        setPruneSelected({});
      } else {
        setNotice(cancelFailureMessage(parsed?.httpStatus));
      }
    } finally {
      setPruneBusy(false);
    }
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
    const stamps = [latestCampCheck?.started_at, latestDataCheck?.started_at].filter(
      Boolean,
    ) as string[];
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
    (latestCampCheck?.details?.hasChanges === true ||
      latestDataCheck?.details?.hasChanges === true);
  const checkDetails = latestCheck?.details ?? null;
  const runError =
    latest && latest.finished_at && !latest.ok
      ? latest.details?.error || "التشغيل فشل من غير رسالة — راجع سجل GitHub Actions."
      : null;

  // زرار الإلغاء بيظهر بس لما فيه تشغيل شغال فعلًا على GitHub (queued/in_progress)،
  // ونصه بيتبع نوع العملية: فحص ولا سحب.
  const runIsLive = Boolean(
    liveRun?.status &&
    ["queued", "in_progress", "waiting", "requested", "pending"].includes(liveRun.status),
  );
  const runningMode = busy ?? (openRun ? (openRun.mode === "check" ? "check" : "apply") : "apply");
  const cancelLabel = runningMode === "check" ? "إلغاء الفحص" : "إلغاء السحب";

  // «أبطال في المصدر»: صفوف game_data بتسجل found = 0 (مش بيانات أبطال)، والرقم
  // الحقيقي بيتكتب في صفوف camp. فبنقراه من آخر صف فيه رقم أبطال فعلي بدل ما
  // ناخد آخر صف في الجدول على العميان.
  const heroCountRow =
    runs.find(
      (run) =>
        typeof run.details?.sourceHeroCount === "number" ||
        (run.source === "camp" && typeof run.found === "number" && run.found > 0),
    ) ?? null;
  const sourceHeroCount =
    heroCountRow?.details?.sourceHeroCount ?? heroCountRow?.found ?? latestApply?.found ?? 0;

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
                    أبطال في المصدر: {toLatinDigits(String(sourceHeroCount))} · اتضاف:{" "}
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
                <Text style={styles.cardLine}>لا توجد عمليات سحب مسجلة حتى الآن.</Text>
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
                  {busy === "check"
                    ? "جارٍ الفحص…"
                    : busy === "apply"
                      ? "جارٍ السحب…"
                      : "تشغيل قيد التنفيذ"}
                </Text>
                <Text style={styles.cardLine}>
                  الخطوة: {progress?.step ?? "بيبدأ"}
                  {progress?.total
                    ? ` · ${toLatinDigits(String(progress.done ?? 0))}/${toLatinDigits(String(progress.total))}`
                    : ""}
                </Text>
                <Text style={styles.cardLine}>الوقت: {elapsedLabel(elapsed)}</Text>
                {liveRun?.status ? (
                  <Text style={styles.cardLine}>
                    حالة GitHub: {GITHUB_STATUS_LABEL[liveRun.status] ?? liveRun.status}
                    {liveRun.conclusion ? ` · ${liveRun.conclusion}` : ""}
                    {liveRun.runId ? ` · #${toLatinDigits(liveRun.runId)}` : ""}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {pruneCandidates.length ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>مرشحين للمسح</Text>
                <Text style={styles.cardLine}>
                  صفوف موجودة عندنا وغير موجودة في المصدر. السحب العادي لا يحذف شيئًا — يُرسل المسح
                  فقط للصفوف التي توافق عليها.
                </Text>
                {pruneCandidates.map((row) => {
                  const id = String(row.id);
                  const picked = Boolean(pruneSelected[id]);
                  return (
                    <View key={id} style={styles.pruneRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardLine}>{row.nameAr || row.name || id}</Text>
                        <Text style={styles.cardLine}>
                          {PRUNE_TYPE_LABEL[row.type ?? ""] ?? row.type ?? "—"}
                          {row.reason ? ` · ${PRUNE_REASON_LABEL[row.reason] ?? row.reason}` : ""}
                          {row.duplicateOf ? ` · مكرر لـ${row.duplicateOf}` : ""}
                          {row.lastSeen ? ` · آخر ظهور ${formatDate(row.lastSeen)}` : ""}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={[styles.pruneAction, picked && styles.pruneActionPicked]}
                        onPress={() =>
                          setPruneSelected((current) => {
                            const next = { ...current };
                            if (next[id]) delete next[id];
                            else next[id] = true;
                            return next;
                          })
                        }
                      >
                        <Text style={styles.pruneActionText}>{picked ? "اتحدد" : "امسح"}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.pruneAction}
                        onPress={() => setPruneDismissed((current) => ({ ...current, [id]: true }))}
                      >
                        <Text style={styles.pruneActionText}>سيب</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={approvePrune}
                  disabled={!pruneApprovedIds.length || pruneBusy}
                  activeOpacity={0.85}
                >
                  <Ionicons name="trash-outline" size={16} color={theme.error} />
                  <Text style={styles.cancelText}>
                    {pruneBusy
                      ? "بيبعت…"
                      : `امسح المحدد (${toLatinDigits(String(pruneApprovedIds.length))})`}
                  </Text>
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
                      {toLatinDigits(
                        String(
                          Object.values(latestDataCheck.details?.sources ?? {}).reduce(
                            (sum, item) => sum + Number(item?.added ?? 0),
                            0,
                          ),
                        ),
                      )}{" "}
                      · اتغيّر{" "}
                      {toLatinDigits(
                        String(
                          Object.values(latestDataCheck.details?.sources ?? {}).reduce(
                            (sum, item) => sum + Number(item?.updated ?? 0),
                            0,
                          ),
                        ),
                      )}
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
                      نصوص تحتاج ترجمة: {toLatinDigits(String(checkDetails.translationPending))}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.cardLine}>لم يتم الفحص بعد.</Text>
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
              <Text style={styles.buttonSecondaryText}>فحص داتا التطبيق</Text>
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
              <Text style={styles.buttonText}>سحب داتا التطبيق</Text>
            </TouchableOpacity>
            {!hasChanges ? (
              <Text style={styles.notice}>
                السحب بيتفعّل بعد ما الفحص يقول إن فيه تغييرات فعلية.
              </Text>
            ) : null}

            {runIsLive ? (
              <TouchableOpacity
                style={[styles.cancelButton, cancelBusy && styles.buttonDisabled]}
                onPress={cancel}
                disabled={cancelBusy}
                activeOpacity={0.85}
              >
                {cancelBusy ? (
                  <ActivityIndicator color={theme.error} size="small" />
                ) : (
                  <Ionicons name="close-circle-outline" size={16} color={theme.error} />
                )}
                <Text style={styles.cancelText}>{cancelBusy ? "بيلغي…" : cancelLabel}</Text>
              </TouchableOpacity>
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
                  {!run.finished_at ? " · قيد التنفيذ" : ""}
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
    pruneRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.separator,
    },
    pruneAction: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.separator,
    },
    pruneActionPicked: { borderColor: theme.error, backgroundColor: theme.error + "18" },
    pruneActionText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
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
