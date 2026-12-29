// src/lib/imageCache.ts
//
// كاش صور الأبطال محليًا عشان تظهر أوفلاين زي البيانات.
//
// - الويب: الصورة بتتخزن كـBlob في IndexedDB، وبنعرضها بـobject URL.
// - الموبايل: بتتنزّل كملف في expo-file-system، وبنعرض مسار الملف.
// - كل صورة ليها فهرس فيه `updated_at`، فلو الرابط اتغيّر بننزّلها تاني.
// - سقف صريح للمجموع: MAX_TOTAL_BYTES. لو عدّى، بنوقف التنزيل.
//
// الصور بتيجي من سيرفرات خارجية (camp.honorofkings.com / wikia)، فالتنزيل
// بيحصل مرة واحدة وبعدها الشاشات بتقرا من المحلي.

import { Platform } from "react-native";
import { getItem, getKeys, removeItem, setItem } from "./offlineStore";
import { fallbackImageUrl } from "./imageUrl";

const INDEX_PREFIX = "imgidx:";
const BLOB_PREFIX = "imgblob:";
/**
 * سقف كاش الصور: ١٥٠ ميجا (قرار طارق ٢٩ ديسمبر).
 *
 * كان جيجا — أكبر بكتير من حجم كل صور التطبيق (≈٣٨ ميجا صور + ≈٢ ميجا داتا
 * مقاسة)، يعني مفيش سقف فعلي، وأي حلقة تحميل غلط كانت بتقدر تملأ الجهاز.
 * ١٥٠ ميجا حوالي ٣ أضعاف الاستخدام الفعلي، فمابيوصلش ليه في الاستخدام العادي
 * (يعني المستخدم مش هيلاقي نفسه بينزّل من الأول)، وفي نفس الوقت بيحمي التخزين.
 *
 * لما السقف يتعدّى بنشيل الأقدم (LRU) لحد ٨٥٪ منه، فمفيش صورة جديدة بتترفض.
 */
export const MAX_TOTAL_BYTES = 150 * 1024 * 1024;
/** النسبة اللي بننزل لها لما نطرد: مساحة تتنفّس قبل الطرد اللي بعده. */
const EVICT_TO_RATIO = 0.85;
const NATIVE_IMAGE_DIR = "images";

export interface ImageIndexEntry {
  url: string;
  /** `updated_at` بتاع البطل وقت التنزيل — بيتغيّر يعني الصورة اتغيّرت. */
  updatedAt?: string | null;
  bytes: number;
  mime?: string | null;
  /** وقت التنزيل (ملي ثانية) — أساس طرد الأقدم لما السقف يتعدّى. */
  savedAt?: number;
}

function hashUrl(url: string): string {
  // FNV-1a: كفاية لتمييز روابط الصور، ومفيش تصادم عملي هنا.
  let hash = 0x811c9dc5;
  for (let i = 0; i < url.length; i += 1) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

const indexKey = (url: string) => `${INDEX_PREFIX}${hashUrl(url)}`;
const blobKey = (url: string) => `${BLOB_PREFIX}${hashUrl(url)}`;

const isWeb = Platform.OS === "web";

/**
 * خريطة فورية للروابط اللي عرفنا إنها متخزنة على الجهاز. الفحص الحقيقي
 * غير متزامن (AsyncStorage + نظام الملفات)، ولو الشاشة استنت كده كانت هترسم
 * الصورة برابط الشبكة الأول وتطلبها من السيرفر كل مرة قبل ما تعرف إنها محلية.
 * الخريطة دي بتخلّي أول رسمة تقرأ من الملف على طول.
 */
const resolvedLocalUris = new Map<string, string>();

/** نسخة فورية من getCachedImageUri: المسار المحلي لو عرفناه قبل كده، أو null. */
export function getCachedImageUriSync(url: string | null | undefined): string | null {
  if (!url) return null;
  return resolvedLocalUris.get(url) ?? null;
}

/**
 * بتحضّر خريطة «الصورة متخزنة على الجهاز» قبل أول رسم.
 *
 * المشكلة اللي بتحلها: الخريطة الفورية فاضية في أول الجلسة، فالصورة الأولى في
 * كل فتحة بتترسم بالرابط البعيد رغم إن ملفها على الجهاز — فتستنى الشبكة ٣-٤
 * ثواني (شكوى طارق عن الكاروسيل ٢٧ ديسمبر). بنديها الروابط اللي هنرسمها
 * فورًا، وهي بتقرا الفهرس المحلي وتملا الخريطة قبل ما الشاشة ترسم.
 */
export async function primeImageCacheIndex(urls: (string | null | undefined)[]): Promise<void> {
  if (isWeb) return;
  const unique = [
    ...new Set(urls.filter((url): url is string => typeof url === "string" && url.length > 0)),
  ];
  if (!unique.length) return;
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return;
  await Promise.all(
    unique.map(async (url) => {
      if (resolvedLocalUris.has(url)) return;
      const entry = await getItem<ImageIndexEntry>(indexKey(url));
      if (!entry) return;
      const path = await nativePath(url);
      if (!path) return;
      try {
        const info = await fs.getInfoAsync(path);
        if (info.exists) resolvedLocalUris.set(url, path);
      } catch {
        // فشل فحص الملف: بنسيبها للشبكة زي ما كانت.
      }
    }),
  );
}

type NativeFs = {
  documentDirectory: string | null;
  getInfoAsync: (path: string) => Promise<{ exists: boolean; size?: number }>;
  makeDirectoryAsync: (path: string, options?: { intermediates?: boolean }) => Promise<void>;
  downloadAsync: (url: string, path: string) => Promise<{ uri?: string; status?: number }>;
  deleteAsync: (path: string, options?: { idempotent?: boolean }) => Promise<void>;
};

let nativeFsPromise: Promise<NativeFs | null> | null = null;

function nativeFs(): Promise<NativeFs | null> {
  if (nativeFsPromise) return nativeFsPromise;
  nativeFsPromise = (async () => {
    try {
      const mod = (await import("expo-file-system/legacy")) as unknown as NativeFs;
      if (!mod?.documentDirectory) return null;
      const dir = `${mod.documentDirectory}${NATIVE_IMAGE_DIR}/`;
      const info = await mod.getInfoAsync(dir);
      if (!info.exists) await mod.makeDirectoryAsync(dir, { intermediates: true });
      return mod;
    } catch {
      return null;
    }
  })();
  return nativeFsPromise;
}

/**
 * امتداد الملف من الرابط نفسه.
 *
 * الملف كان بيتخزن من غير امتداد (هاش بس). التحميل بيعدي، لكن القارئ بعد كده
 * ممكن مايعرفش يفك الملف من غير امتداد — فالصورة تظهر أول مرة (من الشبكة)
 * وبعدها تفضل فول باك (من الملف). ده بالظبط اللي المستخدم وصفه.
 */
function extensionFor(url: string): string {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    const match = pathname.match(/\.(webp|png|jpe?g|gif|avif)$/);
    if (match) return match[1] === "jpeg" ? ".jpg" : `.${match[1]}`;
  } catch {
    // رابط مش صالح: الامتداد الافتراضي.
  }
  return ".img";
}

async function nativePath(url: string): Promise<string | null> {
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return null;
  return `${fs.documentDirectory}${NATIVE_IMAGE_DIR}/${hashUrl(url)}${extensionFor(url)}`;
}

/** المسار القديم (من غير امتداد) — بيتشال مع الصورة عشان مايفضلش زبالة. */
async function legacyNativePath(url: string): Promise<string | null> {
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return null;
  return `${fs.documentDirectory}${NATIVE_IMAGE_DIR}/${hashUrl(url)}`;
}

/** بترجّع URI محلي للصورة لو متخزنة، أو null. */
export async function getCachedImageUri(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  const entry = await getItem<ImageIndexEntry>(indexKey(url));
  if (!entry) {
    resolvedLocalUris.delete(url);
    return null;
  }
  if (isWeb) {
    // الـservice worker بيقدّم الصورة من الكاش لما الرابط نفسه يتطلب، فمفيش
    // داعي لـobject URL هنا.
    return null;
  }
  const path = await nativePath(url);
  if (!path) return null;
  const fs = await nativeFs();
  if (!fs) return null;
  const info = await fs.getInfoAsync(path);
  // ملف بصفر بايت = تنزيل اتقطع (التطبيق اتقفل في النص مثلًا). كان بيتعامل
  // كأنه متخزن، فالصورة بتتحاول تترسم من ملف تالف وتفشل → فول باك للأبد.
  if (!info.exists || (info.size ?? 0) <= 0) {
    resolvedLocalUris.delete(url);
    if (info.exists) await evictImage(url);
    return null;
  }
  resolvedLocalUris.set(url, path);
  return path;
}

/** بتحمّل الصورة كـ<img> عشان الـservice worker يحفظها. */
function warmWebImage(url: string): Promise<boolean> {
  if (typeof window === "undefined" || typeof window.Image === "undefined")
    return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const image = new window.Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = url;
  });
}

/** حجم الصورة من timing API (تقريبي على الويب). */
function webTransferSize(url: string): number {
  try {
    const entry = performance.getEntriesByName(url).pop() as PerformanceResourceTiming | undefined;
    return entry?.transferSize || entry?.encodedBodySize || 0;
  } catch {
    return 0;
  }
}

/**
 * طرد الأقدم لحد ما نوصل للنسبة المستهدفة. بيتنادى بس لما السقف يتعدّى،
 * وبيرتّب بالفهرس (سعر الطرد = قراءة كل المفاتيح، فمابنحصلش كل مرة).
 */
async function evictOldestTo(targetBytes: number): Promise<void> {
  const entries = await listCachedImages();
  if (entries.length === 0) return;
  let total = entries.reduce((sum, entry) => sum + (entry.bytes ?? 0), 0);
  if (total <= targetBytes) return;
  // الأقدم الأول؛ اللي مالهوش savedAt (فهرس قديم) بيعتبر الأقدم.
  entries.sort((a, b) => (a.savedAt ?? 0) - (b.savedAt ?? 0));
  for (const entry of entries) {
    if (total <= targetBytes) break;
    await evictImage(entry.url);
    total -= entry.bytes ?? 0;
  }
}

/** إجمالي حجم الصور المتخزنة بالبايت. */
export async function getImageCacheBytes(): Promise<number> {
  const keys = await getKeys(INDEX_PREFIX);
  const entries = await Promise.all(keys.map((key) => getItem<ImageIndexEntry>(key)));
  return entries.reduce((total, entry) => total + (entry?.bytes ?? 0), 0);
}

export async function isImageCached(url: string, updatedAt?: string | null): Promise<boolean> {
  const entry = await getItem<ImageIndexEntry>(indexKey(url));
  if (!entry) return false;
  if (updatedAt && entry.updatedAt && entry.updatedAt !== updatedAt) return false;
  if (isWeb) return true;
  // الفهرس بيقول «متخزن» مش كفاية: لو الملف اتقطع أو اتمسح من النظام، لازم
  // نعتبره مش موجود عشان يتنزّل تاني مرة واحدة (بدل ما يفضل مكسور للأبد).
  const path = await nativePath(url);
  if (!path) return false;
  const fs = await nativeFs();
  if (!fs) return false;
  try {
    const info = await fs.getInfoAsync(path);
    if (!info.exists || (info.size ?? 0) <= 0) {
      await evictImage(url);
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

/**
 * بتنزّل الصورة وتخزنها. بترجع true لو بقت متخزنة.
 * بترفض التنزيل لو السقف اتعدّى.
 */
export async function cacheImage(
  url: string,
  options: { updatedAt?: string | null; bytesAlreadyUsed?: number } = {},
): Promise<boolean> {
  if (!url) return false;
  const already = await isImageCached(url, options.updatedAt);
  if (already) return true;

  let used = options.bytesAlreadyUsed ?? (await getImageCacheBytes());
  if (used >= MAX_TOTAL_BYTES) {
    // السقف اتعدّى: بنطرد الأقدم ونكمّل بدل ما نرفض الصورة الجديدة.
    await evictOldestTo(MAX_TOTAL_BYTES * EVICT_TO_RATIO);
    used = await getImageCacheBytes();
  }

  if (isWeb) {
    // على الويب مبنقدرش نقرا بايتات الصورة (السيرفر مابيبعتش CORS)، فبنحمّلها
    // كـ<img> عادي — والـservice worker بيحفظها في Cache API ويقدّمها أوفلاين.
    const loaded = await warmWebImage(url);
    if (!loaded) return false;
    const bytes = webTransferSize(url);
    await setItem(indexKey(url), {
      url,
      updatedAt: options.updatedAt ?? null,
      bytes,
      mime: null,
      savedAt: Date.now(),
    } satisfies ImageIndexEntry);
    return true;
  }

  const fs = await nativeFs();
  const path = await nativePath(url);
  if (!fs || !path) return false;
  try {
    await fs.deleteAsync(path, { idempotent: true });
    let result = await fs.downloadAsync(url, path);
    if ((result.status && result.status >= 400) || !result.status) {
      // نفس الملف متاح على أصل بديل — لو الشبكة بتمنع دومين الصور الأساسي.
      const alternate = fallbackImageUrl(url);
      if (!alternate) return false;
      result = await fs.downloadAsync(alternate, path);
      if (result.status && result.status >= 400) return false;
    }
    const info = await fs.getInfoAsync(path);
    if (!info.exists) return false;
    const bytes = info.size ?? 0;
    if (used + bytes > MAX_TOTAL_BYTES) {
      // الصورة دي أكبر من المساحة الفاضية: بنطرد الأقدم ونسيب مكان ليها.
      await evictOldestTo(Math.max(0, MAX_TOTAL_BYTES * EVICT_TO_RATIO - bytes));
      const after = await getImageCacheBytes();
      if (after + bytes > MAX_TOTAL_BYTES) {
        await fs.deleteAsync(path, { idempotent: true });
        return false;
      }
    }
    await setItem(indexKey(url), {
      url,
      updatedAt: options.updatedAt ?? null,
      bytes,
      mime: null,
      savedAt: Date.now(),
    } satisfies ImageIndexEntry);
    resolvedLocalUris.set(url, path);
    return true;
  } catch {
    return false;
  }
}

/** كل الصور المتخزنة (الفهرس بس، من غير البيانات). */
export async function listCachedImages(): Promise<ImageIndexEntry[]> {
  const keys = await getKeys(INDEX_PREFIX);
  const entries = await Promise.all(keys.map((key) => getItem<ImageIndexEntry>(key)));
  return entries.filter((entry): entry is ImageIndexEntry => !!entry && !!entry.url);
}

// ---- إصلاح جماعي ----
// لو جهاز طلع منه كذا صورة تالفة في نفس الجلسة، المشكلة مش صورة واحدة —
// الكاش كله تالف (تنزيلات اتقطعت، مساحة، نسخة قديمة). بنمسح الكاش كله مرة
// واحدة والصور بتتنزّل من جديد وهي بتتعرض، فالشاشة بتصلّح نفسها بدل ما تفضل
// فول باك للأبد. مرة واحدة في الجلسة، وعشان مايحصلش حلقة مسح/تنزيل.
const BULK_FAILURE_THRESHOLD = 6;
let localFailures = 0;
let bulkResetDone = false;
let bulkResetPromise: Promise<void> | null = null;

/** بتتسجل لما صورة من ملف محلي تفشل في الرسم. */
export function noteLocalImageFailure(): void {
  localFailures += 1;
  if (localFailures < BULK_FAILURE_THRESHOLD || bulkResetDone) return;
  bulkResetDone = true;
  void resetImageCache();
}

/** بتمسح كل الصور المتخزنة والفهرس — الصور هتتنزّل تاني وهي بتتعرض. */
export function resetImageCache(): Promise<void> {
  if (bulkResetPromise) return bulkResetPromise;
  bulkResetPromise = (async () => {
    try {
      const keys = await getKeys(INDEX_PREFIX);
      await Promise.all(keys.map((key) => removeItem(key)));
      resolvedLocalUris.clear();
      if (!isWeb) {
        const fs = await nativeFs();
        if (fs?.documentDirectory) {
          const dir = `${fs.documentDirectory}${NATIVE_IMAGE_DIR}/`;
          await fs.deleteAsync(dir, { idempotent: true }).catch(() => {});
          await fs.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
        }
      }
      localFailures = 0;
    } catch {
      // فشل المسح مش مشكلة: كل صورة بتتعامل لوحدها في أسوأ حالة.
    } finally {
      bulkResetPromise = null;
    }
  })();
  return bulkResetPromise;
}

/** بتمسح صورة متخزنة (لما الرابط يتغيّر أو المستخدم يمسح البيانات). */
export async function evictImage(url: string): Promise<void> {
  resolvedLocalUris.delete(url);
  await removeItem(blobKey(url));
  await removeItem(indexKey(url));
  if (!isWeb) {
    const fs = await nativeFs();
    const path = await nativePath(url);
    if (fs && path) await fs.deleteAsync(path, { idempotent: true }).catch(() => {});
    const legacy = await legacyNativePath(url);
    if (fs && legacy) await fs.deleteAsync(legacy, { idempotent: true }).catch(() => {});
  }
}

// ---- كاش-عند-العرض ----
// أي صورة بتتعرض بنجاح على الموبايل بتتحفظ محليًا، فكل اللي المستخدم شافه
// (مهارات، معدات، أركان، تعويذات، أزياء فتحها) بيفضل شغال أوفلاين.
// على الويب نفس النداء بيسجّل الصورة في الفهرس والـservice worker بيحفظ بايتاتها.
const viewQueue: string[] = [];
let viewRunning = 0;
const VIEW_CONCURRENCY = 2;
/** حماية بسيطة من طوابير ضخمة لو شاشة عرضت مئات الصور مرة واحدة. */
const VIEW_QUEUE_LIMIT = 400;

export function cacheImageOnView(url: string | null | undefined): void {
  if (!url || !/^https?:/i.test(url)) return;
  if (viewQueue.includes(url) || viewQueue.length >= VIEW_QUEUE_LIMIT) return;
  viewQueue.push(url);
  void pumpViewQueue();
}

async function pumpViewQueue(): Promise<void> {
  while (viewRunning < VIEW_CONCURRENCY && viewQueue.length > 0) {
    const url = viewQueue.shift() as string;
    viewRunning += 1;
    void (async () => {
      try {
        if (await isImageCached(url)) return;
        const used = await getImageCacheBytes();
        await cacheImage(url, { bytesAlreadyUsed: used });
      } catch {
        // الفشل هنا مش مهم: الصورة ظاهرة أصلًا، وهنحاول مرة أخرى لما تتعرض تاني.
      } finally {
        viewRunning -= 1;
        void pumpViewQueue();
      }
    })();
  }
}
