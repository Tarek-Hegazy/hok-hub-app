// src/lib/networkHealth.ts
//
// «هل السيرفر بيرد؟» غير «هل النت واصل؟». الـNetInfo بيقول إن الجهاز متصل،
// لكن الطلب نفسه ممكن يفشل (سيرفر واقع، 5xx، timeout). قبل كده الشريط كان
// بيقرا NetInfo بس، فالمستخدم في الحالة دي ماكانش بياخد أي إشارة.
//
// الطريقة: بنلفّ fetch اللي بيستخدمه عميل Supabase، ونسجّل آخر نتيجة. نجاح أي
// طلب بيرجّع الحالة طبيعية، وفشل متكرر (٢ مرات ورا بعض) بيعلّمها «متعطلة»
// عشان طلب واحد عابر ما يطلعش شريط.

type Listener = (degraded: boolean) => void;

let degraded = false;
let consecutiveFailures = 0;
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((listener) => listener(degraded));

export const reportRequestResult = (ok: boolean) => {
  if (ok) {
    consecutiveFailures = 0;
    if (degraded) {
      degraded = false;
      emit();
    }
    return;
  }
  consecutiveFailures += 1;
  // ٢ فشل ورا بعض = الخادم لا يستجيب، مش نت عابر.
  if (!degraded && consecutiveFailures >= 2) {
    degraded = true;
    emit();
  }
};

export const isServerDegraded = () => degraded;

// الشاشة اللي على الشاشة دلوقتي بتسجّل دالة إعادة المحاولة بتاعتها هنا، والشريط
// بيستخدمها في زرار «حاول مرة أخرى». آخر شاشة تسجّل هي اللي بتكسب، وأي شاشة بتتشال
// بتفضّي التسجيل لو هي صاحبة التسجيل الحالي.
type RetryHandler = () => void;
let retryHandler: RetryHandler | null = null;

export const setRetryHandler = (handler: RetryHandler) => {
  retryHandler = handler;
  return () => {
    if (retryHandler === handler) retryHandler = null;
  };
};

export const runRetry = () => {
  consecutiveFailures = 0;
  if (degraded) {
    degraded = false;
    emit();
  }
  retryHandler?.();
};

export const subscribeNetworkHealth = (listener: Listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * fetch بيسجّل النتيجة وبس — بيرجّع نفس الاستجابة والاستثناء زي fetch الأصلي
 * بالحرف، فمفيش أي تغيير في السلوك لأي طلب.
 */
export const trackedFetch: typeof fetch = async (input, init) => {
  // عدّادات الجلسة: بتتحسب هنا لأن كل طلبات Supabase بتعدي من البوابة دي.
  sessionCounters.requests += 1;
  const sent = bodySize(init?.body);
  sessionCounters.bytesOut += sent;
  try {
    const response = await fetch(input, init);
    // 5xx = السيرفر نفسه في مشكلة. 4xx خطأ طلب (صلاحيات/بيانات) ومش دليل تعطّل.
    reportRequestResult(response.status < 500);
    const length = Number(response.headers.get("content-length") ?? 0);
    if (Number.isFinite(length) && length > 0) {
      sessionCounters.bytesIn += length;
      if (isImageUrl(urlOf(input))) sessionCounters.imagesBytes += length;
    }
    return response;
  } catch (error) {
    reportRequestResult(false);
    throw error;
  }
};

// ---- عدّادات الجلسة (تليمترية) ----
// بتتقرأ مرة واحدة في نهاية الجلسة، ومابتعملش أي طلب زيادة.
export interface SessionCounters {
  requests: number;
  bytesIn: number;
  bytesOut: number;
  imagesBytes: number;
}

const sessionCounters: SessionCounters = { requests: 0, bytesIn: 0, bytesOut: 0, imagesBytes: 0 };

export const getSessionCounters = (): SessionCounters => ({ ...sessionCounters });

export const resetSessionCounters = () => {
  sessionCounters.requests = 0;
  sessionCounters.bytesIn = 0;
  sessionCounters.bytesOut = 0;
  sessionCounters.imagesBytes = 0;
};

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return (input as Request)?.url ?? "";
}

function bodySize(body: BodyInit | null | undefined): number {
  if (!body) return 0;
  if (typeof body === "string") return body.length;
  if (typeof Blob !== "undefined" && body instanceof Blob) return body.size;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 0;
}

function isImageUrl(url: string): boolean {
  if (!url) return false;
  return /\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i.test(url) || /\/storage\/v1\/object\//i.test(url);
}
