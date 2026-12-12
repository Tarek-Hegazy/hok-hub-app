import { supabase } from "../lib/supabaseClient";

const SHOP_REQUEST_TIMEOUT_MS = 30_000;
const MAX_TOAST_DIAGNOSTIC_LENGTH = 220;

function conciseDiagnostic(value: unknown): string {
  const message = String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
  return message.length > MAX_TOAST_DIAGNOSTIC_LENGTH
    ? `${message.slice(0, MAX_TOAST_DIAGNOSTIC_LENGTH - 1)}…`
    : message;
}

export async function withShopTimeout<T>(request: PromiseLike<T>, operation: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(request),
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`انتهت مهلة ${operation} بعد 30 ثانية. تحقق من الاتصال ثم حاول مجدداً.`)), SHOP_REQUEST_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export async function invokeShopAction<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await withShopTimeout(
    supabase.functions.invoke("handle-purchase", { body: { action, payload } }),
    "الاتصال بالمتجر",
  );
  if (error) throw error;
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

export async function getShopErrorMessage(error: unknown): Promise<string> {
  console.error("Shop purchase/equip request failed:", error);
  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    const context = value.context;
    if (typeof Response !== "undefined" && context instanceof Response) {
      try {
        const body = await context.clone().json() as Record<string, unknown>;
        const bodyMessage = body.error ?? body.message ?? body.msg;
        if (bodyMessage) return conciseDiagnostic(`تعذر تنفيذ طلب المتجر (HTTP ${context.status}): ${String(bodyMessage)}`);
      } catch {
        try {
          const bodyText = await context.clone().text();
          if (bodyText.trim()) return conciseDiagnostic(`تعذر تنفيذ طلب المتجر (HTTP ${context.status}): ${bodyText}`);
        } catch {
          // Fall through to the structured status below.
        }
      }
      if (context.status) return `تعذر تنفيذ طلب المتجر (HTTP ${context.status}).`;
    }

    const code = typeof value.code === "string" ? value.code : "";
    const message = typeof value.message === "string" ? value.message : "";
    const details = typeof value.details === "string" ? value.details : "";
    const hint = typeof value.hint === "string" ? value.hint : "";
    const diagnostic = conciseDiagnostic([code && `(${code})`, message, details, hint].filter(Boolean).join(" — "));
    if (diagnostic) {
      const prefix = code === "42501"
        ? "لا توجد صلاحية لتحديث هذا التخصيص."
        : "تعذر تنفيذ طلب المتجر.";
      return conciseDiagnostic(`${prefix} ${diagnostic}`);
    }
  }
  const fallback = error instanceof Error ? error.message : String(error ?? "خطأ غير معروف");
  return conciseDiagnostic(`تعذر تنفيذ طلب المتجر: ${fallback}`);
}
