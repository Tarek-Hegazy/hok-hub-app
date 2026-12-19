// src/lib/errorLog.ts
//
// سجل الأخطاء التلقائي: بيكتب صف واحد في جدول app_errors في سوبابيز لكل خطأ
// حقيقي في التطبيق (كراش رندر أو خطأ JS غير معالج). الهدف إن أي مشكلة تحصل
// لمستخدم تبقى ظاهرة في لوحة الأدمن بدل ما تضيع في الكونسول.
//
// قواعد مهمة:
// - التسجيل fire-and-forget: عمره ما يرمي استثناء ولا يوقف التطبيق.
// - فشل الشبكة مش خطأ تطبيق، فمش بيتسجل. غير كده كل مستخدم بدون نت هيعمل
//   صفوف بتخفي الأعطال الحقيقية.
// - الصفوف مكرّرة في نفس اليوم بتترفض من قاعدة البيانات (unique على
//   client_key + fingerprint + day)، والرفض ده يعتبر نجاح مش خطأ.

import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { supabase } from "./supabaseClient";
import { md5 } from "./md5";

/** مفتاح معرّف الجهاز: ثابت على الجهاز عشان التكرار اليومي يتعرف عليه. */
const CLIENT_KEY_STORAGE = "hok-cache:error-client-key:v1";

/** أول كام حرف من الرسالة بيدخلوا في البصمة. */
const FINGERPRINT_MESSAGE_LIMIT = 200;

/** رسائل فشل الشبكة: مش بنسجّلها كأخطاء تطبيق. */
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
  /** نوع الخطأ: react للكراش، js لخطأ غير معالج، unhandled لـpromise مرفوض. */
  errorType: string;
  message: string;
  stack?: string | null;
  componentStack?: string | null;
  /** الشاشة اللي حصل فيها الخطأ لو معروفة. */
  screen?: string | null;
}

let clientKeyPromise: Promise<string | null> | null = null;
/** بصمات اتبعت في الجلسة دي، عشان ما نكررش نفس الطلب كل ثانية. */
const sentThisSession = new Set<string>();
/** آخر شاشة معروفة، بيحدّثها الـnavigator. */
let currentScreen: string | null = null;

export function setCurrentScreen(screen: string | null): void {
  currentScreen = screen;
}

function createClientKey(): string {
  const stamp = Date.now().toString(36);
  const random = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join("");
  return `${stamp}-${random}`;
}

/**
 * بيرجّع معرّف الجهاز المحفوظ، أو null لو ماقدرناش نقراه/نحفظه.
 * مهم: لو التخزين فشل منسجّلش الخطأ خالص بدل ما نولّد هوية جديدة — هوية
 * تانية معناها صفوف مكررة في نفس اليوم وكسر الـdedupe.
 * الحالة الوحيدة اللي بنولّد فيها مفتاح هي أول مرة (مفيش مفتاح محفوظ)
 * وبنجح نحفظه.
 */
async function readClientKey(): Promise<string | null> {
  let stored: string | null = null;
  try {
    stored = await AsyncStorage.getItem(CLIENT_KEY_STORAGE);
  } catch {
    return null;
  }
  if (stored && stored.length >= 8 && stored.length <= 100) return stored;

  const fresh = createClientKey();
  try {
    await AsyncStorage.setItem(CLIENT_KEY_STORAGE, fresh);
  } catch {
    // ماقدرناش نحفظه: مش بنستخدمه عشان مايبقاش مفتاح مؤقت بيتغيّر كل مرة.
    return null;
  }
  return fresh;
}

function getClientKey(): Promise<string | null> {
  if (!clientKeyPromise) clientKeyPromise = readClientKey();
  return clientKeyPromise;
}

/** بصمة الخطأ: نفس الخطأ في نفس الشاشة بنفس أول ٢٠٠ حرف = صف واحد في اليوم. */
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
  const version = (Constants.expoConfig as { version?: string } | null)?.version;
  return version ?? "";
}

function deviceInfo(): string {
  return JSON.stringify({
    os: Platform.OS,
    os_version: String(Platform.Version ?? ""),
    is_web: Platform.OS === "web",
  });
}

function todayStamp(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

async function connectionState(): Promise<string> {
  try {
    const state = await NetInfo.fetch();
    if (state.isConnected === false) return "offline";
    if (state.isConnected === true) return "online";
    return "unknown";
  } catch {
    return "unknown";
  }
}

async function currentUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * بيسجّل خطأ واحد. بيرجع بعد ما الطلب يخلص، لكن اللي بينادي عليه في
 * معالجات الأخطاء بيناديه من غير await (fire-and-forget).
 */
export async function logAppError(input: AppErrorInput): Promise<void> {
  try {
    const message = String(input.message ?? "").slice(0, 2000);
    if (!message) return;
    // فشل الشبكة مش عطل تطبيق.
    if (isNetworkErrorMessage(message)) return;

    const screen = input.screen ?? currentScreen;
    const fingerprint = buildFingerprint(input.errorType, screen, message);
    const dedupeKey = `${fingerprint}|${todayStamp()}`;
    if (sentThisSession.has(dedupeKey)) return;
    sentThisSession.add(dedupeKey);

    const [clientKey, userId, connection] = await Promise.all([
      getClientKey(),
      currentUserId(),
      connectionState(),
    ]);
    // مفيش معرّف جهاز ثابت → منسجّلش. صف بهوية مؤقتة بيكسر الـdedupe.
    if (!clientKey) return;

    const { error } = await supabase.from("app_errors").insert({
      user_id: userId,
      source: "auto",
      client_key: clientKey,
      fingerprint,
      day: todayStamp(),
      error_type: input.errorType,
      error_message: message,
      error_stack: (input.stack ?? "").slice(0, 8000) || null,
      component_stack: (input.componentStack ?? "").slice(0, 8000) || null,
      screen,
      app_version: appVersion(),
      platform: Platform.OS,
      device_info: deviceInfo(),
      connection_state: connection,
      screenshot_path: null,
    });

    // التكرار في نفس اليوم مرفوض من القاعدة، وده مش خطأ: الصف موجود بالفعل.
    if (error && error.code !== "23505" && !/duplicate key/i.test(error.message ?? "")) {
      console.warn("[errorLog] insert failed:", error.message);
    }
  } catch (thrown) {
    // عمره ما يرمي: أي فشل في التسجيل نفسه بيتكتب في الكونسول بس.
    console.warn("[errorLog] failed:", thrown instanceof Error ? thrown.message : String(thrown));
  }
}

/**
 * بتركّب معالج الأخطاء العام: أخطاء JS غير المعالجة + الـpromises المرفوضة
 * اللي محدش استقبلها. بيتنادى مرة واحدة عند بداية التطبيق.
 */
export function installGlobalErrorHandlers(): void {
  const globalScope = globalThis as unknown as {
    ErrorUtils?: {
      setGlobalHandler?: (handler: (error: Error, isFatal?: boolean) => void) => void;
      getGlobalHandler?: () => (error: Error, isFatal?: boolean) => void;
    };
    addEventListener?: (type: string, listener: (event: unknown) => void) => void;
  };

  // رياكت نيتف: المعالج العام بيمسك الأخطاء غير المعالجة (بما فيها الـfatal).
  const errorUtils = globalScope.ErrorUtils;
  if (errorUtils?.setGlobalHandler) {
    const previous = errorUtils.getGlobalHandler?.();
    errorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
      void logAppError({
        errorType: isFatal ? "js_fatal" : "js",
        message: error?.message ?? String(error),
        stack: error?.stack ?? null,
      });
      if (previous) previous(error, isFatal);
    });
  }

  // الويب: window.onerror + unhandledrejection.
  if (Platform.OS === "web" && typeof globalScope.addEventListener === "function") {
    globalScope.addEventListener("error", (event: unknown) => {
      const asErrorEvent = event as { message?: string; error?: Error };
      void logAppError({
        errorType: "window_error",
        message: asErrorEvent?.message ?? asErrorEvent?.error?.message ?? "window error",
        stack: asErrorEvent?.error?.stack ?? null,
      });
    });
    globalScope.addEventListener("unhandledrejection", (event: unknown) => {
      const reason = (event as { reason?: unknown })?.reason;
      const asError = reason instanceof Error ? reason : null;
      void logAppError({
        errorType: "unhandled_rejection",
        message: asError?.message ?? String(reason ?? "unhandled rejection"),
        stack: asError?.stack ?? null,
      });
    });
  }
}
