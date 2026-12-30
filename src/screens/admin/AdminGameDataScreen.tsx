// src/screens/admin/AdminGameDataScreen.tsx
//
// «المعدات والأركانا والتعويذات»: حالة آخر سحب لبيانات اللعبة + زرارين:
//   فحص → game_data_request('check')  : بيقارن المصدر بالقاعدة ويكتب النتيجة.
//   سحب  → game_data_request('apply') : بيسحب ويكتب.
// الاتنين بيرجعوا طلب لـGitHub Actions، فالنتيجة بتوصل بعدين: بنستنى
// lastRun.id يتغيّر في game_data_status()، وبعدها بنعرض ملخص التشغيل.
//
// مفيش رقم مكتوب في الشاشة: كل حاجة (الملخص، العدّادات، وقت آخر تشغيل،
// المعلّق، المحتاج ترجمة) بتيجي من game_data_status() زي ما هي.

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
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { userErrorMessage } from "../../lib/userMessages";
import CustomHeader from "../../components/shared/CustomHeader";
import { toLatinDigits } from "../../lib/format";

interface TranslationStatus {
  lastRunAt?: string | null;
  translationFailures?: number;
  missingNames?: { items?: number; arcana?: number; spells?: number };
  needsAttention?: boolean;
}

interface CategoryCounts {
  source?: number;
  added?: number;
  updated?: number;
  unchanged?: number;
  renamed?: number;
  translated?: number;
  needsTranslation?: number;
  hidden?: number;
  duplicates?: number;
  failed?: number;
}

interface LastRun {
  id: number;
  mode: string;
  ok: boolean;
  startedAt: string;
  finishedAt: string | null;
  found: number;
  added: number;
}

interface GameDataStatus {
  hasRun: boolean;
  hasChanges: boolean | null;
  summary: string;
  totals?: {
    added?: number;
    updated?: number;
    renamed?: number;
    hidden?: number;
    duplicates?: number;
    failed?: number;
    needsTranslation?: number;
    pending?: number;
  };
  categories?: Record<string, CategoryCounts>;
  pending?: Record<string, string[]>;
  needsTranslation?: Record<string, string[]>;
  lastRun?: LastRun | null;
}

// ترتيب الفئات هو ترتيب السحب نفسه؛ أي فئة جديدة تيجي من السيرفر بتتعرض
// باسمها زي ما هو بدل ما تختفي.
const CATEGORY_ORDER = ["items", "arcana", "spells"];
const CATEGORY_LABEL: Record<string, string> = {
  items: "المعدات",
  arcana: "الأركانا",
  spells: "التعويذات",
};

const MODE_LABEL: Record<string, string> = {
  check: "فحص",
  apply: "سحب",
  "verify-now": "سحب إجباري",
  "force-now": "سحب إجباري",
  schedule: "سحب مجدول",
  manual: "سحب يدوي",
};

// نفس صيغة شاشة «بيانات اللعبة»: شهر بالاسم + سنة في نص واحد، عشان أرقام
// التاريخ ما تتقلبش في الـRTL (29/12 كانت تظهر 12/29).
const formatDate = (value: string | null | undefined) => {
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

const durationLabel = (run: LastRun | null | undefined) => {
  if (!run?.finishedAt) return null;
  const ms = new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime();
  if (!Number.isFinite(ms) || ms < 0) return null;
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? `${seconds} ثانية` : `${Math.round(seconds / 60)} دقيقة`;
};

const POLL_MS = 4000;
const TIMEOUT_MS = 8 * 60 * 1000;

// التشغيل الجاري بيتسجل على مستوى الموديول مش الشاشة: السحب بياخد ثواني،
// ولو المستخدم طلع من الشاشة ورجع أثناء التشغيل لازم يلاقي «شغال» مش
// «لا يوجد جديد». الإلغاء بيحصل بس لما التشغيل يخلص أو يعدّي السقف.
type PendingRun = { mode: "check" | "apply" | "translate"; startedAt: number; baselineId: number };
let pendingRun: PendingRun | null = null;

export default function AdminGameDataScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [status, setStatus] = useState<GameDataStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"check" | "apply" | "translate" | null>(null);
  const [translation, setTranslation] = useState<TranslationStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (tickRef.current) clearInterval(tickRef.current);
    pollRef.current = null;
    tickRef.current = null;
    setElapsed(0);
  }, []);

  const load = useCallback(async (): Promise<GameDataStatus | null> => {
    const { data, error: rpcError } = await supabase.rpc("game_data_status");
    if (rpcError) {
      setError(userErrorMessage(rpcError, "تعذر قراءة حالة بيانات اللعبة"));
      return null;
    }
    setError(null);
    const next = (data ?? null) as GameDataStatus | null;
    setStatus(next);
    return next;
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const waitForRun = useCallback(
    (previousId: number, mode: "check" | "apply" | "translate", startedAt: number) => {
      stopPolling();
      setBusy(mode);
      setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
      tickRef.current = setInterval(() => {
        setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
      }, 1000);
      pollRef.current = setInterval(async () => {
        const next = await load();
        const latestId = next?.lastRun?.id ?? 0;
        const done = latestId > previousId;
        const timedOut = Date.now() - startedAt > TIMEOUT_MS;
        if (!done && !timedOut) return;
        stopPolling();
        pendingRun = null;
        setBusy(null);
        if (!done) {
          setNotice("تم إرسال الطلب، لكنه لم ينتهِ بعد. اضغط «فحص» بعد قليل لترى النتيجة.");
        } else {
          setNotice(mode === "check" ? "انتهى الفحص." : "انتهى السحب.");
        }
      }, POLL_MS);
    },
    [load, stopPolling],
  );

  useEffect(() => {
    void load().finally(() => setLoading(false));
    // رجوع للشاشة أثناء تشغيل جاري: بنكمّل من نفس نقطة البداية بدل ما نبدأ من
    // الصفر أو نعرض «لا يوجد جديد» والتشغيل لسه شغال.
    const pending = pendingRun;
    if (pending && Date.now() - pending.startedAt < TIMEOUT_MS) {
      setNotice(pending.mode === "check" ? "جارٍ فحص المصدر…" : "جارٍ تنفيذ السحب على السيرفر…");
      waitForRun(pending.baselineId, pending.mode, pending.startedAt);
    }
    return () => stopPolling();
  }, [load, stopPolling, waitForRun]);

  // حالة الترجمة: بتتقري من translation_status() عشان لو المزوّد وقع أو فيه
  // صفوف لسه إنجليزي، الأدمن يشوف تحذير هنا مش في اللوج.
  const loadTranslation = useCallback(async () => {
    const { data } = await supabase.rpc("translation_status");
    const row = (data ?? null) as TranslationStatus | null;
    setTranslation(row);
    return row;
  }, []);

  useEffect(() => {
    void loadTranslation();
  }, [loadTranslation]);

  const request = async (mode: "check" | "apply" | "translate") => {
    setBusy(mode);
    setNotice(null);
    const before = await load();
    const previousId = before?.lastRun?.id ?? 0;

    const { data, error: rpcError } = await supabase.rpc("game_data_request", { p_mode: mode });
    if (rpcError) {
      setBusy(null);
      pendingRun = null;
      setNotice(userErrorMessage(rpcError, "تعذر تشغيل الطلب"));
      return;
    }
    const result = data as { ok?: boolean; error?: string } | null;
    if (!result?.ok) {
      setBusy(null);
      pendingRun = null;
      setNotice(
        result?.error === "missing_token"
          ? "توكن GitHub غير مهيأ على السيرفر — يحتاج إلى إضافته مرة واحدة."
          : "لم يُنفَّذ الطلب. أعد المحاولة أو راجع إعدادات السيرفر.",
      );
      return;
    }
    setNotice(
      mode === "check"
        ? "جارٍ فحص المصدر…"
        : mode === "translate"
          ? "جارٍ ترجمة الصفوف التي ما زالت بالإنجليزية…"
          : "جارٍ تنفيذ السحب على السيرفر…",
    );
    const startedAt = Date.now();
    pendingRun = { mode, startedAt, baselineId: previousId };
    waitForRun(previousId, mode, startedAt);
  };

  const lastRun = status?.lastRun ?? null;
  const hasChanges = status?.hasChanges === true;
  const categories = status?.categories ?? {};
  const categoryKeys = [
    ...CATEGORY_ORDER.filter((key) => categories[key]),
    ...Object.keys(categories).filter((key) => !CATEGORY_ORDER.includes(key)),
  ];
  const totals = status?.totals;
  const pendingTotal = totals?.pending ?? 0;
  const needsTranslationTotal = totals?.needsTranslation ?? 0;

  const missingNames =
    (translation?.missingNames?.items ?? 0) +
    (translation?.missingNames?.arcana ?? 0) +
    (translation?.missingNames?.spells ?? 0);
  const translationWarning =
    translation?.needsAttention === true ||
    missingNames > 0 ||
    (translation?.translationFailures ?? 0) > 0;

  const busyLabel = (mode: "check" | "apply" | "translate") =>
    `${mode === "check" ? "بيفحص" : "بيسحب"}… ${elapsed} ث`;

  return (
    <View style={styles.container}>
      <CustomHeader
        title="المعدات والأركانا والتعويذات"
        subtitle="السحب من كتالوج اللعبة الرسمي"
        canGoBack
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {translationWarning ? (
          // تحذير الترجمة: بيتعرض لما المزوّد يفشل أو لما تبقى فيه صفوف لسه
          // إنجليزي. البيانات نفسها محفوظة وماظاهرة، والمطلوب ترجمة بس.
          <View
            style={{
              borderWidth: BORDER.hairline,
              borderColor: theme.warning,
              backgroundColor: theme.errorWash,
              borderRadius: RADIUS.card,
              padding: SPACING.md,
              marginBottom: SPACING.md,
              gap: 6,
            }}
          >
            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8 }}>
              <Ionicons name="language-outline" size={18} color={theme.warning} />
              <Text
                style={{
                  color: theme.textPrimary,
                  fontFamily: APP_FONT.regular,
                  fontSize: 14,
                  textAlign: "right",
                  flex: 1,
                }}
              >
                توجد صفوف ما زالت بالإنجليزية وتحتاج ترجمة
              </Text>
            </View>
            <Text
              style={{
                color: theme.textMuted,
                fontFamily: APP_FONT.regular,
                fontSize: 12,
                textAlign: "right",
              }}
            >
              معدات {toLatinDigits(String(translation?.missingNames?.items ?? 0))} · أركانا{" "}
              {toLatinDigits(String(translation?.missingNames?.arcana ?? 0))} · تعويذات{" "}
              {toLatinDigits(String(translation?.missingNames?.spells ?? 0))} — البيانات محفوظة
              وماظاهرة بالإنجليزي.
            </Text>
            <TouchableOpacity
              onPress={() => void request("translate")}
              disabled={busy !== null}
              style={{
                alignSelf: "flex-start",
                backgroundColor: theme.primary,
                borderRadius: RADIUS.md,
                paddingHorizontal: SPACING.md,
                paddingVertical: 8,
                opacity: busy ? 0.6 : 1,
              }}
            >
              <Text
                style={{ color: theme.onPrimaryFill, fontFamily: APP_FONT.regular, fontSize: 13 }}
              >
                {busy === "translate" ? busyLabel("translate") : "ترجم الناقص"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={theme.primary} size="large" style={styles.loader} />
        ) : error && !status ? (
          <View style={styles.errorCard}>
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
            <TouchableOpacity
              style={styles.buttonSecondary}
              onPress={() => {
                setLoading(true);
                void load().finally(() => setLoading(false));
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="refresh-outline" size={18} color={theme.primary} />
              <Text style={styles.buttonSecondaryText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>الحالة</Text>
              <Text
                style={[styles.summary, { color: hasChanges ? theme.primary : theme.textPrimary }]}
              >
                {status?.summary ?? "لا توجد بيانات من السيرفر."}
              </Text>
              {busy ? (
                <Text style={[styles.cardLine, { color: theme.primary }]}>
                  هناك تشغيل قيد التنفيذ الآن — ستظهر النتيجة هنا تلقائيًا.
                </Text>
              ) : null}
              {lastRun ? (
                <>
                  <Text style={styles.cardLine}>
                    آخر تشغيل: {MODE_LABEL[lastRun.mode] ?? lastRun.mode} ·{" "}
                    {formatDate(lastRun.startedAt)}
                  </Text>
                  <Text style={styles.cardLine}>
                    قِرا من المصدر: {lastRun.found}
                    {lastRun.added ? ` · اتضاف: ${lastRun.added}` : ""}
                    {durationLabel(lastRun) ? ` · المدة: ${durationLabel(lastRun)}` : ""}
                  </Text>
                  <Text
                    style={[styles.cardLine, { color: lastRun.ok ? theme.success : theme.error }]}
                  >
                    {lastRun.ok ? "التشغيل نجح" : "التشغيل فيه خطأ"}
                  </Text>
                </>
              ) : status?.hasRun ? (
                <Text style={styles.cardLine}>لا توجد تفاصيل للتشغيل الأخير.</Text>
              ) : null}
            </View>

            {categoryKeys.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {hasChanges ? "ما تغيّر بالفئة" : "المصدر بالفئة"}
                </Text>
                {categoryKeys.map((key) => {
                  const counts = categories[key] ?? {};
                  const details = [
                    counts.added ? `جديد ${counts.added}` : null,
                    counts.updated ? `متغيّر ${counts.updated}` : null,
                    counts.renamed ? `اتغيّر اسمه ${counts.renamed}` : null,
                    counts.hidden ? `اتخفت ${counts.hidden}` : null,
                    counts.duplicates ? `تكرار ${counts.duplicates}` : null,
                    counts.translated ? `اتترجم ${counts.translated}` : null,
                    counts.failed ? "المصدر فشل" : null,
                  ].filter(Boolean);
                  return (
                    <View key={key} style={styles.categoryRow}>
                      <Text style={styles.categoryName}>{CATEGORY_LABEL[key] ?? key}</Text>
                      <Text style={styles.categoryMeta}>
                        {typeof counts.source === "number" ? `المصدر ${counts.source} · ` : ""}
                        {details.length ? details.join(" · ") : "لا يوجد تغيير"}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {pendingTotal > 0 || needsTranslationTotal > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>محتاج متابعة</Text>
                {pendingTotal > 0 ? (
                  <Text style={styles.cardLine}>
                    {pendingTotal} عنصر في اللعبة الرسمية وليس بعد في المصدر العالمي — مسجّل ومعلّق،
                    ولا يُكتب في التطبيق.
                  </Text>
                ) : null}
                {needsTranslationTotal > 0 ? (
                  <Text style={styles.cardLine}>
                    {needsTranslationTotal} نص يحتاج ترجمة (الاسم الإنجليزي موجود والعربي لم يُضف
                    بعد).
                  </Text>
                ) : null}
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.buttonSecondary, busy !== null && styles.buttonDisabled]}
              onPress={() => void request("check")}
              disabled={busy !== null}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="فحص"
            >
              {busy === "check" ? (
                <ActivityIndicator color={theme.primary} size="small" />
              ) : (
                <Ionicons name="search-outline" size={18} color={theme.primary} />
              )}
              <Text style={styles.buttonSecondaryText}>
                {busy === "check" ? busyLabel("check") : "فحص"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, busy !== null && styles.buttonDisabled]}
              onPress={() => void request("apply")}
              disabled={busy !== null}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="سحب"
            >
              {busy === "apply" ? (
                <ActivityIndicator color={theme.background} size="small" />
              ) : (
                <Ionicons name="cloud-download-outline" size={18} color={theme.background} />
              )}
              <Text style={styles.buttonText}>
                {busy === "apply" ? busyLabel("apply") : "سحب الآن"}
              </Text>
            </TouchableOpacity>

            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            {error && status ? (
              <Text style={[styles.notice, { color: theme.error }]}>
                {error} — البيانات المعروضة من آخر قراءة ناجحة.
              </Text>
            ) : null}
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
    summary: {
      ...TYPOGRAPHY.body,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 24,
    },
    cardLine: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    categoryRow: {
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
      paddingTop: 6,
      gap: 2,
    },
    categoryName: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, textAlign: "right" },
    categoryMeta: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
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
    notice: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    errorCard: { gap: SPACING.md },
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
