// src/lib/contentVersions.ts
//
// النسخة الموحّدة للمحتوى: طلب واحد صغير بيرجّع رقم نسخة كل جدول (وبعده عدّاد
// الصفوف)، والتطبيق بيقارن بالأرقام اللي على الجهاز. لو مفيش تغيير مفيش أي
// طلب تاني خالص.
//
// قبل كده كل جدول كان بيسأل عن نفسه لوحده (فحص لكل جدول)، و٧ جداول مفيش عليها
// trigger بيحرّك updated_at فكانت بتتنزّل كاملة كل فتحة كتحوّط. الجدول
// `content_versions` على السيرفر بقى هو المصدر الواحد، والـtriggers هي اللي
// بتزوّد الرقم مع أي إضافة أو تعديل أو حذف.
//
// الكاش هنا في الذاكرة ومدته قصيرة: كل شاشة بتسأل عن نفس النسخة في نفس الفتحة
// بتاخد نفس الرد من غير طلب تاني، وأول ما التطبيق يرجع من الخلفية بيتصفّر
// عشان التغييرات اللي حصلت وهو واقف توصل.

import { supabase } from "./supabaseClient";
import { readCache, saveCache } from "./offlineCache";
import { markContentSynced, shouldSkipContentSync } from "./contentSyncGate";
import { flushViewCounters } from "./viewCounters";

export interface TableVersion {
  /** بيزيد مع أي INSERT/UPDATE/DELETE على الجدول. */
  version: number;
  /** عدد صفوف الجدول على السيرفر (بيقل مع الحذف). */
  rows: number;
}

export type ContentManifest = Record<string, TableVersion>;

/** مدة صلاحية القراءة في الذاكرة: نفس الفتحة بتعمل طلب نسخة واحد. */
const MANIFEST_TTL_MS = 2 * 60 * 1000;

let snapshot: { at: number; map: ContentManifest | null } | null = null;
let inflight: Promise<ContentManifest | null> | null = null;

/** نسخة المانيفست المحفوظة على الجهاز — بتُستخدم في الأيام المقفولة (بوابة اليوم). */
const MANIFEST_CACHE_KEY = "hok-cache:content-manifest:v1";

async function readCachedManifest(): Promise<ContentManifest | null> {
  const cached = await readCache<ContentManifest>(MANIFEST_CACHE_KEY);
  return cached && typeof cached === "object" ? cached : null;
}

async function fetchManifest(): Promise<ContentManifest | null> {
  const { data, error } = await supabase
    .from("content_versions")
    .select("table_name,version,rows_count");
  if (error || !Array.isArray(data)) return null;
  const map: ContentManifest = {};
  for (const row of data as { table_name: string; version: number; rows_count: number }[]) {
    map[row.table_name] = {
      version: Number(row.version) || 0,
      rows: Number(row.rows_count) || 0,
    };
  }
  return map;
}

/**
 * نسخة المحتوى الحالية. طلب واحد لكل فتحة (أو لكل دقيقتين)، والطلبات المتوازية
 * بتشارك نفس الطلب الجاري. لو الشبكة فشلت بترجّع آخر نسخة معروفة أو null —
 * يعني «مش عارفين»، مش «مفيش تغيير».
 */
/**
 * هل آخر نسخة معروفة جات من الشبكة فعلاً؟
 *
 * مهم جدًا: لما نكون أوفلاين بنرد من مانيفست محفوظ، وساعتها «الرد الفاضي من
 * السيرفر» مش رد سيرفر — هو فشل شبكة. من غير العلامة دي كان في كود بيعتبر
 * القايمة الفاضية «الجدول اتفضي بجد» ويمسح كاش الجهاز (حصل مع مقارن البيلد).
 */
let lastManifestLive = false;

export function isManifestLive(): boolean {
  return lastManifestLive;
}

export async function getContentManifest(force = false): Promise<ContentManifest | null> {
  const now = Date.now();
  if (!force && snapshot && now - snapshot.at < MANIFEST_TTL_MS) {
    return snapshot.map;
  }
  // بوابة اليوم: لو المحتوى اتسحب النهاردة، بنرد من النسخة المحفوظة على الجهاز
  // من غير أي طلب شبكة. أول فتحة بعد نص الليل (أو تحديث يدوي) بتعدّي عادي.
  if (!force && (await shouldSkipContentSync())) {
    const cached = await readCachedManifest();
    if (cached) {
      snapshot = { at: Date.now(), map: cached };
      return cached;
    }
  }
  if (inflight) return inflight;
  inflight = fetchManifest()
    .then((map) => {
      snapshot = { at: Date.now(), map };
      lastManifestLive = map !== null;
      if (map) {
        void saveCache(MANIFEST_CACHE_KEY, map);
        void markContentSynced();
        // نفس لحظة طلب «في جديد؟» اليومي: بنبعت عدادات المشاهدات اللي اتجمعت
        // على الجهاز في طلب واحد صغير. مفيش أي كتابة على كل فتحة شاشة.
        void flushViewCounters();
      }
      return map;
    })
    .catch(() => {
      lastManifestLive = false;
      return snapshot?.map ?? null;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** بيتصفّر لما التطبيق يرجع من الخلفية: أول شاشة بتسأل تاني بطلب واحد. */
export function resetContentManifest(): void {
  snapshot = null;
}

/** بصمة الجدول بنفس شكل البصمة القديمة: "<عدد الصفوف>:<رقم النسخة>". */
export function manifestVersion(
  map: ContentManifest | null,
  table: string,
): { version: string; count: number } | null {
  const entry = map?.[table];
  if (!entry) return null;
  return { version: `${entry.rows}:${entry.version}`, count: entry.rows };
}

/**
 * بيانات آخر تنزيل كامل لجدول: أعلى updated_at (نقطة بداية الدلتا) وعدد صفوف
 * الجدول على السيرفر وقتها. العدّاد هو اللي بيعرّفنا إن فيه صف اتشال، لأن
 * الحذف مابيسيبش أثر في updated_at.
 */
export interface SyncMeta {
  watermark: string | null;
  count: number;
}

const syncMetaKey = (table: string): string => `hok-cache:sync-meta:${table}`;

export async function readSyncMeta(table: string): Promise<SyncMeta | null> {
  const stored = await readCache<SyncMeta>(syncMetaKey(table));
  if (!stored || typeof stored !== "object") return null;
  const count = Number((stored as SyncMeta).count);
  const watermark = (stored as SyncMeta).watermark;
  if (!Number.isFinite(count)) return null;
  return { count, watermark: typeof watermark === "string" ? watermark : null };
}

export async function saveSyncMeta(table: string, meta: SyncMeta): Promise<void> {
  await saveCache<SyncMeta>(syncMetaKey(table), meta);
}
