// src/lib/errorLog.ts
//
// سجل الأخطاء التلقائي: صف واحد في app_errors لكل خطأ حقيقي في التطبيق.
//
// قاعدة الكراش: المعالج العام لازم يبني الصف ويبعته **من غير أي await**، لأن
// expo-updates بيقتل العملية بعد الخطأ القاتل على طول. عشان كده السياق كله
// (مفتاح الجهاز، الجلسة، حالة الشبكة) بيتقرا مرة واحدة في primeErrorContext
// عند بداية التشغيل. الصف بيتحفظ محليًا الأول وبعدين بيتبعت، فلو العملية ماتت
// قبل ما الطلب يخرج، التشغيل اللي بعده بيبعته.
//
// - fire-and-forget: عمره ما يرمي استثناء.
// - فشل الشبكة مش خطأ تطبيق (ما عدا الأخطاء القاتلة، بنسجلها مهما كانت).
// - التكرار في نفس اليوم مرفوض من القاعدة (unique) والرفض ده نجاح.

import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabaseClient";
import { md5 } from "./md5";
import * as Updates from "expo-updates";

const CLIENT_KEY_STORAGE = "hok-cache:error-client-key:v1";
const OUTBOX_STORAGE = "hok-cache:error-outbox:v1";
const OUTBOX_LIMIT = 20;
const LAUNCH_MARKER_STORAGE = "hok-cache:launch-marker:v1";
const LAUNCH_MARKER_MAX_AGE_MS = 10 * 60 * 1000;
const INTENTIONAL_RELOAD_STORAGE = "hok-cache:intentional-reload:v1";
const INTENTIONAL_RELOAD_MAX_AGE_MS = 2 * 60 * 1000;
/** أقصى عدد مراحل بنحفظها في علامة التشغيل (الخط الزمني للفتحة). */
const STAGE_TIMELINE_LIMIT = 40;
const FINGERPRINT_MESSAGE_LIMIT = 200;
/** قد إيه بنستنى قبل تسليم الخطأ القاتل للمعالج القديم اللي بيقتل العملية. */
const FATAL_HANDOFF_DELAY_MS = 2500;
const INSERT_TIMEOUT_MS = 10000;

const NETWORK_ERROR_PATTERNS = [
  "network request failed",
  "failed to fetch",
  "load failed",
  "networkerror",
  "network error",
  "timeout",
  "timed out",
  "etimedout",
  "econnrefused",
  "econnreset",
  "enetunreach",
  "operation was aborted",
  "aborted",
  "offline",
  "no internet",
  "internet connection",
  "connection lost",
];

export interface AppErrorInput {
  errorType: string;
  message: string;
  stack?: string | null;
  componentStack?: string | null;
  screen?: string | null;
  /** حقول زيادة بتتحط في device_info (مثلًا خط زمني لفتحة ماتت). */
  deviceInfoExtra?: Record<string, unknown>;
}

type AppErrorRow = Record<string, unknown>;

interface OutboxEntry {
  id: string;
  row: AppErrorRow;
}

/** السياق المجهّز مرة واحدة عند بداية التشغيل — كله قراءة من الذاكرة بعد كده. */
const primed = {
  clientKey: null as string | null,
  userId: null as string | null,
  accessToken: null as string | null,
  connection: "unknown",
};

let primedStarted = false;
let launchId = "";
let launchStage = "boot";
let launchStartedAt = 0;
const stageTimeline: { s: string; ms: number }[] = [];

/** بصمات اتبعت في الجلسة دي. */
const sentThisSession = new Set<string>();
let currentScreen: string | null = null;

/** سلسلة كتابة على التخزين: كل عملية بتستنى اللي قبلها. */
let storageChain: Promise<unknown> = Promise.resolve();

function onStorage<T>(work: () => Promise<T>): Promise<T | null> {
  const next = storageChain.then(work).catch(() => null);
  storageChain = next.catch(() => undefined);
  return next;
}

export function setCurrentScreen(screen: string | null): void {
  currentScreen = screen;
}

function createClientKey(): string {
  const stamp = Date.now().toString(36);
  const random = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join("");
  return `${stamp}-${random}`;
}

function createLaunchId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * علامة التشغيل: بنسجل آخر مرحلة وصلها التطبيق. لو العملية ماتت قبل "content"
 * (كراش نيتف أو قتل من النظام، يعني معالج الأخطاء ماشافهوش)، التشغيل اللي بعده
 * بيسجل صف process_death. من غيره الموت ده كان بيضيع من غير أثر.
 */
export function markLaunchStage(stage: string): void {
  launchStage = stage;
  if (!launchId) launchId = createLaunchId();
  if (!launchStartedAt) launchStartedAt = Date.now();
  const ms = Date.now() - launchStartedAt;
  if (stageTimeline.length < STAGE_TIMELINE_LIMIT) stageTimeline.push({ s: stage, ms });
  const marker = JSON.stringify({
    launchId,
    stage,
    ts: Date.now(),
    startedAt: launchStartedAt,
    stages: stageTimeline,
    // هوية النسخة اللي الفتحة دي شغالة عليها: لو العملية ماتت، الصف اللي
    // التشغيل اللي بعده بيكتبه بيبقى فيه أنهي أوتا كانت شغالة بالظبط.
    update: updateInfo(),
  });
  void onStorage(() => AsyncStorage.setItem(LAUNCH_MARKER_STORAGE, marker));
}

/**
 * ريستارت مقصود (زرار «رستر الآن» أو أي reloadAsync من التطبيق): بنحط علامة
 * قبل إعادة التشغيل، فالتشغيل اللي بعده مايسجلش «موت غامض» وهو كان ريستارت
 * إحنا اللي طلبناه. العلامة بتتقري وتتمسح مرة واحدة.
 */
export async function markIntentionalReload(): Promise<void> {
  try {
    await onStorage(() => AsyncStorage.setItem(INTENTIONAL_RELOAD_STORAGE, String(Date.now())));
  } catch {
    // لو الكتابة فشلت، أسوأ حاجة صف موت وهمي واحد — مش مشكلة أكبر.
  }
}

export function primeErrorContext(): void {
  if (primedStarted) return;
  primedStarted = true;
  launchId = createLaunchId();
  launchStartedAt = Date.now();
  // مفتاح في الذاكرة من أول لحظة، عشان أي كراش قبل قراءة التخزين يتسجل.
  primed.clientKey = createClientKey();

  void onStorage(async () => {
    const stored = await AsyncStorage.getItem(CLIENT_KEY_STORAGE);
    if (stored && stored.length >= 8 && stored.length <= 100) {
      primed.clientKey = stored;
      return;
    }
    await AsyncStorage.setItem(CLIENT_KEY_STORAGE, primed.clientKey ?? createClientKey());
  });

  void (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      primed.userId = data.session?.user?.id ?? null;
      primed.accessToken = data.session?.access_token ?? null;
    } catch {
      // من غير جلسة بنبعت كـanon بـuser_id فاضي (مسموح في سياسة الإدخال).
    }
  })();

  void (async () => {
    try {
      const state = await NetInfo.fetch();
      primed.connection =
        state.isConnected === false ? "offline" : state.isConnected === true ? "online" : "unknown";
    } catch {
      primed.connection = "unknown";
    }
  })();

  void reportPreviousLaunchIfCrashed();
  void flushErrorOutbox();
}

async function reportPreviousLaunchIfCrashed(): Promise<void> {
  try {
    // ريستارت مقصود؟ العلامة بتتكتب قبل reloadAsync وبتتمسح أول قراءة.
    const reloadRaw = await onStorage(() => AsyncStorage.getItem(INTENTIONAL_RELOAD_STORAGE));
    let intentionalReload = false;
    if (reloadRaw) {
      const reloadAt = Number(reloadRaw);
      intentionalReload =
        Number.isFinite(reloadAt) && Date.now() - reloadAt < INTENTIONAL_RELOAD_MAX_AGE_MS;
      await onStorage(() => AsyncStorage.removeItem(INTENTIONAL_RELOAD_STORAGE));
    }
    if (intentionalReload) return;

    // القراءة من نفس سلسلة التخزين: لازم تسبق كتابة علامة التشغيل الحالي،
    // وإلا بنقرا علامتنا إحنا ومش بنشوف موت التشغيل اللي فات.
    const raw = await onStorage(() => AsyncStorage.getItem(LAUNCH_MARKER_STORAGE));
    if (!raw) return;
    const marker = JSON.parse(raw) as {
      launchId?: string;
      stage?: string;
      ts?: number;
      startedAt?: number;
      stages?: { s?: string; ms?: number }[];
      update?: {
        update_id?: string | null;
        runtime_version?: string | null;
        embedded_launch?: boolean | null;
      };
    };
    if (!marker?.ts || !marker?.stage) return;
    if (marker.launchId === launchId) return;
    if (Date.now() - marker.ts > LAUNCH_MARKER_MAX_AGE_MS) return;
    if (marker.stage === "content") return;
    logAppError({
      errorType: "process_death",
      message: `التطبيق قفل قبل ما يوصل للمحتوى — آخر مرحلة: ${marker.stage}`,
      screen: marker.stage,
      // الخط الزمني للفتحة اللي ماتت (مرحلة + مللي ثانية من بداية التشغيل) +
      // هوية النسخة اللي كانت شغالة. ده اللي بيقول فين وقف بالظبط.
      deviceInfoExtra: {
        prev_launch_stages: Array.isArray(marker.stages)
          ? marker.stages.slice(0, STAGE_TIMELINE_LIMIT)
          : null,
        prev_launch_started_at: marker.startedAt ?? null,
        prev_launch_update_id: marker.update?.update_id ?? null,
        prev_launch_runtime_version: marker.update?.runtime_version ?? null,
        prev_launch_embedded: marker.update?.embedded_launch ?? null,
      },
    });
  } catch {
    // العلامة مش موجودة أو بايظة.
  }
}

export function buildFingerprint(
  errorType: string,
  screen: string | null | undefined,
  message: string,
): string {
  return md5(`${errorType}|${screen ?? ""}|${(message ?? "").slice(0, FINGERPRINT_MESSAGE_LIMIT)}`);
}

export function isNetworkErrorMessage(message: string | null | undefined): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return NETWORK_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

function appVersion(): string {
  try {
    return (Constants.expoConfig as { version?: string } | null)?.version ?? "";
  } catch {
    return "";
  }
}

/**
 * هوية نسخة الكود اللي التطبيق شغال عليها. من غيرها كل الصفوف بتقول
 * app_version نفسه (1.0.5) للـAPK ولكل أوتا، فمستحيل تعرف أنهي نسخة كراشت.
 * expo-updates بيقول: updateId (null لو الباندل المدمج)، runtimeVersion،
 * وisEmbeddedLaunch (true لو شغال على الباندل اللي جوه الـAPK).
 */
function updateInfo(): Record<string, unknown> {
  try {
    return {
      update_id: Updates.updateId ?? null,
      runtime_version: Updates.runtimeVersion ?? null,
      embedded_launch:
        typeof Updates.isEmbeddedLaunch === "boolean" ? Updates.isEmbeddedLaunch : null,
    };
  } catch {
    return {};
  }
}

function deviceInfo(extra?: Record<string, unknown>): string {
  try {
    return JSON.stringify({
      os: Platform.OS,
      os_version: String(Platform.Version ?? ""),
      is_web: Platform.OS === "web",
      launch_stage: launchStage,
      ...updateInfo(),
      ...(extra ?? {}),
    });
  } catch {
    return "";
  }
}

function todayStamp(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** الأخطاء القاتلة بتتسجل مهما كانت رسالتها: إحنا عايزين سبب الموت. */
function isAlwaysLogged(errorType: string): boolean {
  return errorType === "js_fatal" || errorType === "react" || errorType === "process_death";
}
/** بيبني الصف من غير أي await — كل حاجة جاهزة من primeErrorContext. */
function buildRow(input: AppErrorInput): AppErrorRow | null {
  const message = String(input.message ?? "").slice(0, 2000);
  if (!message) return null;
  if (!isAlwaysLogged(input.errorType) && isNetworkErrorMessage(message)) return null;

  const screen = input.screen ?? currentScreen;
  const fingerprint = buildFingerprint(input.errorType, screen, message);
  const dedupeKey = `${fingerprint}|${todayStamp()}`;
  if (sentThisSession.has(dedupeKey)) return null;
  sentThisSession.add(dedupeKey);

  return {
    user_id: primed.userId,
    source: "auto",
    client_key: primed.clientKey,
    fingerprint,
    day: todayStamp(),
    error_type: input.errorType,
    error_message: message,
    error_stack: (input.stack ?? "").slice(0, 8000) || null,
    component_stack: (input.componentStack ?? "").slice(0, 8000) || null,
    screen,
    app_version: appVersion(),
    platform: Platform.OS,
    device_info: deviceInfo(input.deviceInfoExtra),
    connection_state: primed.connection,
    screenshot_path: null,
  };
}

type PostOutcome = "ok" | "retry" | "drop";

/**
 * إرسال مباشر لـPostgREST بدل supabase-js: مفيش await قبل الطلب نفسه، فالطلب
 * بيخرج في أول لحظة ممكنة.
 */
async function postRow(row: AppErrorRow): Promise<PostOutcome> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => {
        try {
          controller.abort();
        } catch {
          // مفيش حاجة.
        }
      }, INSERT_TIMEOUT_MS)
    : null;
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/app_errors`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${primed.accessToken ?? SUPABASE_ANON_KEY}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      signal: controller?.signal,
    });
    // 201 نجاح، و409 معناه الصف موجود بالفعل (نفس الخطأ النهاردة).
    if (response.ok || response.status === 409) return "ok";
    // جلسة مش صالحة أو سيرفر واقع: بنحتفظ بالصف ونبعته بعدين.
    if (response.status === 401 || response.status === 403) return "retry";
    if (response.status >= 500) return "retry";
    // 400/422: الصف نفسه مرفوض، إعادة الإرسال مش هتنفع.
    return "drop";
  } catch {
    return "retry";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readOutbox(): Promise<OutboxEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(OUTBOX_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OutboxEntry[]) : [];
  } catch {
    return [];
  }
}

async function writeOutbox(list: OutboxEntry[]): Promise<void> {
  if (list.length) await AsyncStorage.setItem(OUTBOX_STORAGE, JSON.stringify(list));
  else await AsyncStorage.removeItem(OUTBOX_STORAGE);
}

function enqueueEntry(entry: OutboxEntry): Promise<void> {
  return onStorage(async () => {
    const list = await readOutbox();
    const next = list.filter((item) => item && item.id !== entry.id).slice(-(OUTBOX_LIMIT - 1));
    next.push(entry);
    await writeOutbox(next);
  }).then(() => undefined);
}

function dequeueEntry(id: string): Promise<void> {
  return onStorage(async () => {
    const list = await readOutbox();
    await writeOutbox(list.filter((item) => item && item.id !== id));
  }).then(() => undefined);
}

/** بيحفظ الصف محليًا الأول، وبعدين بيبعته. نجح أو مرفوض نهائيًا → بيتشال. */
function deliver(row: AppErrorRow): void {
  const entry: OutboxEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    row,
  };
  // الاتنين بيبدأوا مع بعض: الكتابة المحلية (عشان الصف ما يضيعش لو العملية
  // اتقتلت) والإرسال على الشبكة (عشان الطلب يخرج بأسرع وقت).
  void enqueueEntry(entry).catch(() => undefined);
  void postRow(entry.row)
    .then((outcome) => {
      if (outcome === "ok" || outcome === "drop") return dequeueEntry(entry.id);
      return undefined;
    })
    .catch(() => undefined);
}

/** بيبعت أي أخطاء محفوظة من تشغيل سابق. بيتنادى مرة عند بداية التشغيل. */
export async function flushErrorOutbox(): Promise<void> {
  try {
    const list = (await onStorage(readOutbox)) ?? [];
    for (const entry of list) {
      if (!entry?.row) {
        await dequeueEntry(entry?.id ?? "");
        continue;
      }
      const outcome = await postRow(entry.row);
      if (outcome === "ok" || outcome === "drop") await dequeueEntry(entry.id);
      else break;
    }
  } catch {
    // المحفوظ بيفضل مكانه ويتبعت التشغيل الجاي.
  }
}

/**
 * بيسجّل خطأ واحد. مش async في جوهره: الصف بيتبني ويتبعت على طول، والدالة
 * بترجع Promise خلاص اتعملت (للتوافق مع النداءات القديمة).
 */
export function logAppError(input: AppErrorInput): Promise<void> {
  try {
    const row = buildRow(input);
    if (row) deliver(row);
  } catch {
    // عمره ما يرمي.
  }
  return Promise.resolve();
}

/**
 * بتركّب معالج الأخطاء العام: أخطاء JS غير المعالجة + الـpromises المرفوضة.
 * بيتنادى مرة واحدة عند بداية التطبيق (index.ts).
 *
 * الفرق المهم عن قبل: الخطأ القاتل بيتسجل بالكامل قبل تسليمه للمعالج القديم،
 * والتسليم نفسه بيتأخر FATAL_HANDOFF_DELAY_MS عشان الطلب يخرج فعلاً على
 * الشبكة قبل ما expo-updates يقتل العملية.
 */
export function installGlobalErrorHandlers(): void {
  const globalScope = globalThis as unknown as {
    ErrorUtils?: {
      setGlobalHandler?: (handler: (error: Error, isFatal?: boolean) => void) => void;
      getGlobalHandler?: () => (error: Error, isFatal?: boolean) => void;
    };
    addEventListener?: (type: string, listener: (event: unknown) => void) => void;
  };

  const errorUtils = globalScope.ErrorUtils;
  if (errorUtils?.setGlobalHandler) {
    const previous = errorUtils.getGlobalHandler?.();
    errorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
      try {
        logAppError({
          errorType: isFatal ? "js_fatal" : "js",
          message: error?.message ?? String(error),
          stack: error?.stack ?? null,
        });
      } catch {
        // مفيش حاجة تمنع التسليم للمعالج القديم.
      }
      if (!previous) return;
      if (isFatal) {
        // بنسلّم متأخر: العملية بتتقفل بعد التسليم على طول.
        setTimeout(() => {
          try {
            previous(error, isFatal);
          } catch {
            // مفيش حاجة.
          }
        }, FATAL_HANDOFF_DELAY_MS);
        return;
      }
      previous(error, isFatal);
    });
  }

  // الويب: window.onerror + unhandledrejection.
  if (Platform.OS === "web" && typeof globalScope.addEventListener === "function") {
    globalScope.addEventListener("error", (event: unknown) => {
      const asErrorEvent = event as { message?: string; error?: Error };
      logAppError({
        errorType: "window_error",
        message: asErrorEvent?.message ?? asErrorEvent?.error?.message ?? "window error",
        stack: asErrorEvent?.error?.stack ?? null,
      });
    });
    globalScope.addEventListener("unhandledrejection", (event: unknown) => {
      const reason = (event as { reason?: unknown })?.reason;
      const asError = reason instanceof Error ? reason : null;
      logAppError({
        errorType: "unhandled_rejection",
        message: asError?.message ?? String(reason ?? "unhandled rejection"),
        stack: asError?.stack ?? null,
      });
    });
  }
}
