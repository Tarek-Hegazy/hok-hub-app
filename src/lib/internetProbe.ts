// src/lib/internetProbe.ts
//
// «متوصل بواي فاي» مش معناها «فيه نت». NetInfo بيقول حالة الواجهة بس، وممكن
// الجهاز يبقى على شبكة مفيهاش إنترنت فعلي. هنا بنعمل طلب حقيقي صغير على
// Supabase (صف واحد من app_settings) بتايم آوت ٤ ثواني، والنتيجة هي اللي
// بتحدد إن المستخدم أوفلاين.
//
// الفحص مشترك على مستوى التطبيق كله: طلب واحد بس في أي لحظة، ونتيجته بتوصل
// لكل الشاشات، فمفيش ٣٠ شاشة بتعمل ٣٠ طلب كل دقيقة.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabaseClient";

export type InternetStatus = "online" | "offline" | "server-error";

// ٤ ثواني كانت قصيرة على شبكة موبايل باردة (DNS + TLS + أول طلب)، وكانت
// بتخلي الفحص يقول «أوفلاين» والنت شغال.
const PROBE_TIMEOUT_MS = 7000;
// مسافة صغيرة بين محاولة وأخواتها لما الفحص يفشل — بنأكد قبل ما نحكم.
const CONFIRM_DELAY_MS = 1200;
// أقل مسافة بين فحصين متتاليين (مش بنفحص كل ثانية).
const MIN_GAP_MS = 5000;

let lastStatus: InternetStatus | null = null;
let lastProbeAt = 0;
let inFlight: Promise<InternetStatus> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

const listeners = new Set<(status: InternetStatus) => void>();

const emit = (status: InternetStatus) => listeners.forEach((listener) => listener(status));

async function runProbe(): Promise<InternetStatus> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/app_settings?select=key&limit=1`, {
      method: "GET",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      cache: "no-store",
      signal: controller.signal,
    });
    if (response.ok) return "online";
    // 5xx معناها إننا وصلنا للسيرفر وهو اللي واقع — مش النت مقطوع.
    if (response.status >= 500) return "server-error";
    // أي رد تاني (4xx) معناه إن الطلب وصل ووصل منه رد، فالنت شغال.
    return "online";
  } catch {
    // فشل الشبكة أو التايم آوت = أوفلاين حقيقي.
    return "offline";
  } finally {
    clearTimeout(timeout);
  }
}

export function getInternetStatus(): InternetStatus | null {
  return lastStatus;
}

/**
 * بيفحص النت فعليًا ويرجّع النتيجة. `force` بيتخطى أقل مسافة بين فحصين
 * (بيستخدم عند رجوع التطبيق من الخلفية أو عند فشل طلب).
 */
export function checkInternet(force = false): Promise<InternetStatus> {
  if (inFlight) return inFlight;
  const now = Date.now();
  if (!force && lastStatus && now - lastProbeAt < MIN_GAP_MS) {
    return Promise.resolve(lastStatus);
  }
  lastProbeAt = now;
  inFlight = (async () => {
    // فشل واحد مش دليل: طلب واحد بيفشل عادي على شبكة بتتقطع لحظة (تبديل
    // واي فاي/داتا، أول طلب بعد الإقلاع، تايم آوت عابر). بنأكد بمحاولة
    // تانية قبل ما نعلن «مفيش نت» — عشان البانر الأحمر ما يطلعش والنت شغال.
    let status = await runProbe();
    if (status === "offline") {
      await new Promise((resolve) => setTimeout(resolve, CONFIRM_DELAY_MS));
      status = await runProbe();
    }
    inFlight = null;
    lastStatus = status;
    emit(status);
    return status;
  })();
  return inFlight;
}

/**
 * اشتراك في نتيجة الفحص. أول مشترك بيشغّل الفحص الدوري (٤٥ ثانية)، وآخر
 * مشترك بيمنعه.
 */
export function subscribeInternetStatus(listener: (status: InternetStatus) => void) {
  listeners.add(listener);
  if (!timer) {
    void checkInternet(true);
    timer = setInterval(() => {
      void checkInternet(true);
    }, 45_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}
