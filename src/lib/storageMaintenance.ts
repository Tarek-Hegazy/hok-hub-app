// src/lib/storageMaintenance.ts
//
// قياس وتنظيف مساحة التطبيق.
//
// ليه: طارق شاف على جهازه (أندرويد) ١٤٠ ميجا «بيانات مستخدم» — أكبر بكتير من
// كل صور التطبيق (≈٣٨ ميجا) + كل داتاه (≈٢ ميجا). السبب ملفات الصور اليتيمة:
// كل صورة اتنزّلت قبل إصلاح الامتداد اتنزّلت تاني بامتداد وفضلت القديمة من غير
// امتداد، وكل رابط صورة اتغيّر على السيرفر ساب ملف وراه.
//
// التقسيمة اللي شاشة «إدارة التخزين» بتعرضها (طارق، ٢٩ ديسمبر):
// ١. كاش الصور — صور متخزنة فعلاً. قابلة للمسح (بترجع تتنزّل لما تفتح الشاشات).
// ٢. داتا متراكمة — صفوف مخزنة بقيت ملهاش لزمة (بطل اتشال من الداتا مثلًا).
// ٣. ملفات مؤقتة ويتيمة — ملفات مش في الفهرس + صور نزّلها المستخدم مؤقتًا.
// ٤. الداتا الأساسية — المحتوى المخزن والحساب. **للعلم بس، مابيتلمسش.**
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { cachedImageFileNames, getImageCacheBytes, resetImageCache } from "./imageCache";

const isWeb = Platform.OS === "web";
const IMAGE_DIR = "images";
const OFFLINE_DIR = "offline";
/** بادئة صور «تحميل» اللي المستخدم بيحفظها من شاشة قصة البطل. */
const TEMP_PREFIX = "hokhub-";
/** اسم ملف صف البطل في offlineStore: `hero:108` → `hero_3A108.json`. */
const HERO_FILE = /^hero_3A(\w+)\.json$/;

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

export interface DirUsage {
  /** اسم المجلد (أو اسم ملف في جذر documentDirectory). */
  name: string;
  bytes: number;
  files: number;
}

export interface KeyUsage {
  key: string;
  bytes: number;
}

export interface StorageBreakdown {
  /** كاش الصور المتخزنة فعلاً (موجودة في الفهرس). */
  imagesBytes: number;
  /** داتا متراكمة: صفوف مخزنة ملهاش لزمة (بطل مش في الداتا الحالية). */
  staleDataBytes: number;
  /** ملفات مؤقتة ويتيمة: مش في الفهرس + صور المستخدم المؤقتة. */
  tempBytes: number;
  /** الداتا الأساسية: المحتوى المخزن والحساب — للعلم بس. */
  coreDataBytes: number;
  /** إجمالي اللي المستخدم يقدر يمسحه. */
  clearableBytes: number;
  /** مجلدات documentDirectory التانية (offline, SQLite, ExponentExperienceData…). */
  directories: DirUsage[];
  /** كل اللي اتقاس على الجهاز: صور + مجلدات + قاعدة AsyncStorage. */
  totalAppBytes: number;
  /** حجم قاعدة AsyncStorage المنطقي (مفاتيح + قيم). */
  asyncStorageBytes: number;
  asyncKeyCount: number;
  /** أكبر مفاتيح AsyncStorage. */
  asyncTopKeys: KeyUsage[];
}

const EMPTY: StorageBreakdown = {
  imagesBytes: 0,
  staleDataBytes: 0,
  tempBytes: 0,
  coreDataBytes: 0,
  clearableBytes: 0,
  directories: [],
  totalAppBytes: 0,
  asyncStorageBytes: 0,
  asyncKeyCount: 0,
  asyncTopKeys: [],
};

/** حد أقصى للملفات اللي بنمشي عليها — القياس مايعلقش الشاشة لو المجلد ضخم. */
const WALK_FILE_LIMIT = 6000;

async function walkDir(fs: NativeFs, path: string, counter: { files: number }): Promise<number> {
  let total = 0;
  for (const name of await listDir(fs, path)) {
    if (counter.files >= WALK_FILE_LIMIT) break;
    const child = `${path}${name}`;
    const info = await fs.getInfoAsync(child).catch(() => ({ exists: false }));
    if (info.exists && (info.size ?? 0) > 0 && (info as { isDirectory?: boolean }).isDirectory) {
      total += await walkDir(fs, `${child}/`, counter);
      continue;
    }
    if (info.exists && (info as { isDirectory?: boolean }).isDirectory) {
      total += await walkDir(fs, `${child}/`, counter);
      continue;
    }
    counter.files += 1;
    total += info.size ?? 0;
  }
  return total;
}

/** بيقيس قاعدة AsyncStorage: الحجم المنطقي وأكبر المفاتيح. */
async function measureAsyncStorage(): Promise<{
  bytes: number;
  count: number;
  top: KeyUsage[];
}> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    if (!keys.length) return { bytes: 0, count: 0, top: [] };
    const usage: KeyUsage[] = [];
    for (let i = 0; i < keys.length; i += 200) {
      const chunk = keys.slice(i, i + 200);
      const pairs = await AsyncStorage.multiGet(chunk);
      for (const [key, value] of pairs) {
        // كل حرف في JS نص = ٢ بايت تقريبًا في التخزين.
        usage.push({ key, bytes: (key.length + (value?.length ?? 0)) * 2 });
      }
    }
    usage.sort((a, b) => b.bytes - a.bytes);
    const bytes = usage.reduce((sum, item) => sum + item.bytes, 0);
    return { bytes, count: keys.length, top: usage.slice(0, 5) };
  } catch {
    return { bytes: 0, count: 0, top: [] };
  }
}

async function sizeOf(fs: NativeFs, path: string): Promise<number> {
  try {
    const info = await fs.getInfoAsync(path);
    return info.exists ? (info.size ?? 0) : 0;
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

/**
 * بيقيس كل بند لوحده.
 *
 * @param knownHeroIds معرّفات الأبطال الموجودة في الداتا الحالية — أي صف بطل
 *   مخزن مش من ضمنها بيتحسب «داتا متراكمة».
 */
export async function measureStorage(knownHeroIds?: Set<string>): Promise<StorageBreakdown> {
  if (isWeb) {
    const images = await getImageCacheBytes();
    const async = await measureAsyncStorage();
    return {
      ...EMPTY,
      imagesBytes: images,
      clearableBytes: images,
      asyncStorageBytes: async.bytes,
      asyncKeyCount: async.count,
      asyncTopKeys: async.top,
      totalAppBytes: images + async.bytes,
    };
  }
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return EMPTY;

  const dir = `${fs.documentDirectory}${IMAGE_DIR}/`;
  const expected = await cachedImageFileNames();
  const names = await listDir(fs, dir);
  let imagesBytes = 0;
  let tempBytes = 0;
  for (const name of names) {
    const size = await sizeOf(fs, `${dir}${name}`);
    if (expected.has(name)) imagesBytes += size;
    else tempBytes += size;
  }
  for (const name of await listDir(fs, fs.documentDirectory)) {
    if (!name.startsWith(TEMP_PREFIX)) continue;
    tempBytes += await sizeOf(fs, `${fs.documentDirectory}${name}`);
  }

  const offlineDir = `${fs.documentDirectory}${OFFLINE_DIR}/`;
  let staleDataBytes = 0;
  let coreDataBytes = 0;
  for (const name of await listDir(fs, offlineDir)) {
    const size = await sizeOf(fs, `${offlineDir}${name}`);
    const heroMatch = knownHeroIds ? HERO_FILE.exec(name) : null;
    if (heroMatch && !knownHeroIds?.has(heroMatch[1])) staleDataBytes += size;
    else coreDataBytes += size;
  }

  // كل مجلد تاني تحت documentDirectory (offline / SQLite / ExponentExperienceData…).
  const counter = { files: 0 };
  const directories: DirUsage[] = [];
  for (const name of await listDir(fs, fs.documentDirectory)) {
    if (counter.files >= WALK_FILE_LIMIT) break;
    if (name === IMAGE_DIR) continue;
    const path = `${fs.documentDirectory}${name}`;
    const info = await fs.getInfoAsync(path).catch(() => ({ exists: false }));
    if (!info.exists) continue;
    if ((info as { isDirectory?: boolean }).isDirectory) {
      const before = counter.files;
      const bytes = await walkDir(fs, `${path}/`, counter);
      directories.push({ name: `${name}/`, bytes, files: counter.files - before });
    } else {
      counter.files += 1;
      directories.push({ name, bytes: info.size ?? 0, files: 1 });
    }
  }
  directories.sort((a, b) => b.bytes - a.bytes);

  const async = await measureAsyncStorage();
  const dirBytes = directories.reduce((sum, dir) => sum + dir.bytes, 0);

  return {
    imagesBytes,
    staleDataBytes,
    tempBytes,
    coreDataBytes,
    clearableBytes: imagesBytes + staleDataBytes + tempBytes,
    directories,
    totalAppBytes: imagesBytes + tempBytes + dirBytes + async.bytes,
    asyncStorageBytes: async.bytes,
    asyncKeyCount: async.count,
    asyncTopKeys: async.top,
  };
}

export interface StorageSelection {
  images?: boolean;
  staleData?: boolean;
  temp?: boolean;
}

/**
 * بيمسح البنود اللي المستخدم اختارها بس.
 * الداتا الأساسية (offlineStore كله ما عدا الصفوف المتراكمة) والحساب مابيتلمسوش.
 */
export async function clearStorageSelection(
  selection: StorageSelection,
  knownHeroIds?: Set<string>,
): Promise<{ before: StorageBreakdown; after: StorageBreakdown; freedBytes: number }> {
  const before = await measureStorage(knownHeroIds);

  if (selection.images && !isWeb) await resetImageCache().catch(() => undefined);

  if (!isWeb) {
    const fs = await nativeFs();
    if (fs?.documentDirectory) {
      if (selection.temp) {
        const dir = `${fs.documentDirectory}${IMAGE_DIR}/`;
        const expected = await cachedImageFileNames();
        for (const name of await listDir(fs, dir)) {
          if (expected.has(name)) continue;
          await fs.deleteAsync(`${dir}${name}`, { idempotent: true }).catch(() => undefined);
        }
        for (const name of await listDir(fs, fs.documentDirectory)) {
          if (!name.startsWith(TEMP_PREFIX)) continue;
          await fs
            .deleteAsync(`${fs.documentDirectory}${name}`, { idempotent: true })
            .catch(() => undefined);
        }
      }
      if (selection.staleData && knownHeroIds) {
        const offlineDir = `${fs.documentDirectory}${OFFLINE_DIR}/`;
        for (const name of await listDir(fs, offlineDir)) {
          const match = HERO_FILE.exec(name);
          if (!match || knownHeroIds.has(match[1])) continue;
          await fs.deleteAsync(`${offlineDir}${name}`, { idempotent: true }).catch(() => undefined);
        }
      }
    }
  }

  const after = await measureStorage(knownHeroIds);
  return { before, after, freedBytes: Math.max(0, before.clearableBytes - after.clearableBytes) };
}

/** «٣٨.٤ م.ب» / «٨٥٠ ك.ب» — أرقام لاتينية زي باقي التطبيق. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 ك.ب";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} م.ب`;
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}
