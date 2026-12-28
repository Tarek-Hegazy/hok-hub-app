// src/lib/userMessages.ts
//
// رسالة واحدة صالحة للمستخدم بدل نص الخطأ التقني.
//
// القاعدة: المستخدم مايشوفش `TypeError: Network request failed` ولا أكواد
// Postgres. التفاصيل التقنية بتتكتب في سجل الأخطاء (app_errors) والكونسول،
// واللي بيظهر في التوست جملة عربية مفهومة.

const NETWORK_PATTERNS = [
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
  "aborted",
  "offline",
  "no internet",
  "internet connection",
  "connection lost",
];

const AUTH_PATTERNS = [
  "jwt",
  "token",
  "session",
  "not authenticated",
  "unauthenticated",
  "401",
  "403",
  "invalid claim",
  "auth",
];

function rawMessage(error: unknown): string {
  if (error instanceof Error) return error.message ?? "";
  if (error && typeof error === "object") {
    const value = (error as { message?: unknown }).message;
    if (typeof value === "string") return value;
  }
  return typeof error === "string" ? error : "";
}

export const USER_MESSAGE_NETWORK = "لا يوجد اتصال بالإنترنت — تحقق من الشبكة وحاول مرة أخرى";
export const USER_MESSAGE_AUTH = "انتهت الجلسة — سجّل الدخول من جديد";
export const USER_MESSAGE_GENERIC = "حدث خطأ — حاول مرة أخرى";
export const USER_MESSAGE_FORBIDDEN = "هذه الصفحة للإدارة فقط";
export const USER_MESSAGE_NOT_ALLOWED = "هذا الإجراء غير مسموح لك";

// ردود قاعدة البيانات اللي بتوصل خام زي «admin only» أو «permission denied»
// بتتحوّل لجملة عربية، والتفاصيل التقنية بتتكتب في سجل الأخطاء بس.
const FORBIDDEN_PATTERNS = [
  "admin only",
  "permission denied",
  "not allowed",
  "forbidden",
  "insufficient",
  "42501",
];

/**
 * بيرجّع جملة عربية مفهومة. أي تفاصيل تقنية بتتشال من اللي المستخدم بيشوفه.
 */
export function userErrorMessage(error: unknown, fallback: string = USER_MESSAGE_GENERIC): string {
  const message = rawMessage(error);
  if (!message) return fallback;
  const lower = message.toLowerCase();
  if (NETWORK_PATTERNS.some((pattern) => lower.includes(pattern))) return USER_MESSAGE_NETWORK;
  if (FORBIDDEN_PATTERNS.some((pattern) => lower.includes(pattern))) {
    return lower.includes("admin only") ? USER_MESSAGE_FORBIDDEN : USER_MESSAGE_NOT_ALLOWED;
  }
  if (AUTH_PATTERNS.some((pattern) => lower.includes(pattern))) return USER_MESSAGE_AUTH;
  return fallback;
}
