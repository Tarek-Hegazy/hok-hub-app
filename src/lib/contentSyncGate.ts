// src/lib/contentSyncGate.ts
//
// بوابة سحب المحتوى اليومية.
//
// القاعدة (طارق، ٢٧ ديسمبر): المحتوى بيتسحب مرة واحدة في اليوم لكل جهاز.
// أول فتحة بعد نص الليل = سحب. باقي اليوم = كاش بس، من غير أي طلب محتوى
// ولا حتى طلب النسخة (content_versions).
//
// اليوم محسوب بتاريخ الجهاز المحلي (yyyy-mm-dd) مش بعدد ساعات، عشان
// «بعد نص الليل» تبقى مفهومة للمستخدم.
//
// الاستثناءات اللي بتفضل لايف ومابتتأثرش بالبوابة: الشات، الفرق، النقط،
// الشراء، التصويت، وبيانات الحساب (الرول/الصلاحيات بتتقرا لايف من profiles).
//
// زرار «تحديث» اليدوي بيتخطى البوابة، ومسموح مرة واحدة في اليوم.

import { getItem, setItem } from "./offlineStore";

const SYNC_DATE_KEY = "hok-cache:content-sync-date:v1";
const MANUAL_DATE_KEY = "hok-cache:content-manual-refresh-date:v1";

/** تاريخ محلي بصيغة yyyy-mm-dd (مش UTC، عشان نص الليل يبقى بتوقيت الجهاز). */
export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** تحديث يدوي مطلوب في نفس الفتحة (بيتصفّر بعد أول قراءة). */
let forcedOnce = false;

export function forceContentSyncOnce(): void {
  forcedOnce = true;
}

/** هل اتسحب المحتوى النهاردة؟ */
export async function syncedToday(): Promise<boolean> {
  const stored = await getItem<string>(SYNC_DATE_KEY);
  return typeof stored === "string" && stored === localDateKey();
}

/** هل نتخطى طلبات المحتوى في الفتحة دي؟ */
export async function shouldSkipContentSync(): Promise<boolean> {
  if (forcedOnce) return false;
  return syncedToday();
}

/** بعد سحب ناجح: سجّل تاريخ اليوم، وصفّر طلب التخطي اليدوي. */
export async function markContentSynced(): Promise<void> {
  forcedOnce = false;
  await setItem(SYNC_DATE_KEY, localDateKey());
}

/** هل الزرار اليدوي مسموح النهاردة؟ (مرة واحدة في اليوم) */
export async function canManualRefreshToday(): Promise<boolean> {
  const stored = await getItem<string>(MANUAL_DATE_KEY);
  return !(typeof stored === "string" && stored === localDateKey());
}

export async function markManualRefresh(): Promise<void> {
  await setItem(MANUAL_DATE_KEY, localDateKey());
}
