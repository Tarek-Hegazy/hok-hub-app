// src/lib/storageMaintenance.ts
//
// قياس وتنظيف مساحة التطبيق.
//
// ليه: طارق شاف على جهازه (أندرويد) ١٤٠ ميجا «بيانات مستخدم» — أكبر بكتير من
// كل صور التطبيق (≈٣٨ ميجا) + كل داتاه (≈٢ ميجا). السبب ملفات الصور اليتيمة:
// كل رابط صورة اتغيّر على السيرفر ساب ملف، وكل صورة اتنزّلت قبل إصلاح الامتداد
// اتنزّلت تاني بامتداد وفضلت القديمة من غير امتداد. الملفات دي بتتحسب على
// المستخدم ومش بيستخدمها حد.
//
// القاعدة اللي بنمشي عليها:
// - **كاش الصور** (مجلد images) + **الملفات المؤقتة** (صور نزّلها المستخدم من
//   شاشة قصة البطل) = بيتقاسوا وبيتمسحوا.
// - **المحتوى المخزن** (offlineStore: تفاصيل الأبطال والجداول والبروفايل) =
//   بيتقاس للعرض بس، **عمره ما بيتمسح** من هنا. الحساب كذلك.
import { Platform } from "react-native";
import { cachedImageFileNames, getImageCacheBytes, resetImageCache } from "./imageCache";

const isWeb = Platform.OS === "web";
const IMAGE_DIR = "images";
const OFFLINE_DIR = "offline";
/** بادئة صور «تحميل» اللي المستخدم بيحفظها من شاشة قصة البطل. */
const TEMP_PREFIX = "hokhub-";

type NativeFs = {
  documentDirectory: string | null;
  readDirectoryAsync: (path: string) => Promise<string[]>;
  getInfoAsync: (path: string) => Promise<{ exists: boolean; size?: number }>;
  deleteAsync: (path: string, options?: { idempotent?: boolean }) => Promise<void>;
  makeDirectoryAsync: (path: string, options?: { intermediates?: boolean }) => Promise<void>;
};

let fsPromise: Promise<NativeFs | null> | null = null;

function nativeFs(): Promise<NativeFs | null> {
  if (fsPromise) return fsPromise;
  fsPromise = (async () => {
    try {
      const mod = (await import("expo-file-system/legacy")) as unknown as NativeFs;
      return mod?.documentDirectory ? mod : null;
    } catch {
      return null;
    }
  })();
  return fsPromise;
}

export interface StorageBreakdown {
  /** إجمالي اللي بيتشال لما المستخدم يدوس «تنظيف». */
  cacheBytes: number;
  /** صور متخزنة فعلاً وموجودة في الفهرس. */
  imagesBytes: number;
  /** ملفات في مجلد الصور مش في الفهرس (يتيمة أو نسخة قديمة). */
  orphanBytes: number;
  /** ملفات مؤقتة نزّلها المستخدم (hokhub-*). */
  tempBytes: number;
  /** المحتوى المخزن — للعرض بس، مابيتمسحش. */
  dataBytes: number;
}

const EMPTY: StorageBreakdown = {
  cacheBytes: 0,
  imagesBytes: 0,
  orphanBytes: 0,
  tempBytes: 0,
  dataBytes: 0,
};

async function sizeOf(fs: NativeFs, path: string): Promise<number> {
  try {
    const info = await fs.getInfoAsync(path);
    return info.exists ? info.size ?? 0 : 0;
  } catch {
    return 0;
  }
}

async function listDir(fs: NativeFs, path: string): Promise<string[]> {
  try {
    return await fs.readDirectoryAsync(path);
  } catch {
    return [];
  }
}

async function dirBytes(fs: NativeFs, path: string): Promise<number> {
  const names = await listDir(fs, path);
  let total = 0;
  for (const name of names) total += await sizeOf(fs, `${path}${name}`);
  return total;
}

/** بيقيس الكاش والملفات والمحتوى المخزن من غير ما يمسح حاجة. */
export async function measureStorage(): Promise<StorageBreakdown> {
  if (isWeb) {
    // على الويب الصور في الـservice worker وIndexedDB — بنعرض حجم الفهرس بس.
    const images = await getImageCacheBytes();
    return { ...EMPTY, cacheBytes: images, imagesBytes: images };
  }
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return EMPTY;

  const dir = `${fs.documentDirectory}${IMAGE_DIR}/`;
  const expected = await cachedImageFileNames();
  const names = await listDir(fs, dir);
  let imagesBytes = 0;
  let orphanBytes = 0;
  for (const name of names) {
    const size = await sizeOf(fs, `${dir}${name}`);
    if (expected.has(name)) imagesBytes += size;
    else orphanBytes += size;
  }

  let tempBytes = 0;
  for (const name of await listDir(fs, fs.documentDirectory)) {
    if (!name.startsWith(TEMP_PREFIX)) continue;
    tempBytes += await sizeOf(fs, `${fs.documentDirectory}${name}`);
  }

  const dataBytes = await dirBytes(fs, `${fs.documentDirectory}${OFFLINE_DIR}/`);

  return {
    imagesBytes,
    orphanBytes,
    tempBytes,
    dataBytes,
    cacheBytes: imagesBytes + orphanBytes + tempBytes,
  };
}

/**
 * بيمسح كاش الصور + الملفات اليتيمة + المؤقتة.
 * المحتوى المخزن (offlineStore) والحساب مش داخلين هنا خالص.
 */
export async function clearStorageCache(): Promise<{
  before: StorageBreakdown;
  after: StorageBreakdown;
  freedBytes: number;
}> {
  const before = await measureStorage();

  // كاش الصور والفهرس: الدالة دي بتمسح مجلد الصور كله وتعيد إنشاءه.
  await resetImageCache();

  if (!isWeb) {
    const fs = await nativeFs();
    if (fs?.documentDirectory) {
      const dir = `${fs.documentDirectory}${IMAGE_DIR}/`;
      // أي ملف فضل في المجلد بعد resetImageCache = يتيم أو مقفول وقت المسح.
      for (const name of await listDir(fs, dir)) {
        await fs.deleteAsync(`${dir}${name}`, { idempotent: true }).catch(() => undefined);
      }
      await fs.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
      // الملفات المؤقتة اللي المستخدم نزّلها.
      for (const name of await listDir(fs, fs.documentDirectory)) {
        if (!name.startsWith(TEMP_PREFIX)) continue;
        await fs.deleteAsync(`${fs.documentDirectory}${name}`, { idempotent: true }).catch(
          () => undefined,
        );
      }
    }
  }

  const after = await measureStorage();
  return { before, after, freedBytes: Math.max(0, before.cacheBytes - after.cacheBytes) };
}

/** «٣٨.٤ م.ب» / «٨٥٠ ك.ب» — أرقام لاتينية زي باقي التطبيق. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 ك.ب";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} م.ب`;
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}
