// src/lib/offlineStore.ts
//
// تخزين محلي للكاش الثقيل: تفاصيل الأبطال، وصور الأبطال بعدين.
//
// ليه مش redux-persist؟ على الويب redux-persist بيحفظ في localStorage، وسقفه
// ٥ ميجا بالظبط. تفاصيل ١٢٠ بطل لوحدها بتعدّي ٤ ميجا، فالتخزين بيتملي والكتابة
// بتفشل في صمت — ده كان سبب إن الـprefetch بيقف عند ١١٠ بطل.
//
// - الويب: IndexedDB (مفيش سقف عملي زي localStorage).
// - الموبايل: ملفات في expo-file-system (مش AsyncStorage).
//
// الواجهة كلها async وبترجع بهدوء: أي فشل في التخزين مابيوقفش التطبيق.

import { Platform } from "react-native";

const DB_NAME = "hok-offline";
const DB_VERSION = 1;
const STORE = "kv";
const NATIVE_DIR = "offline";

type Idb = IDBDatabase | null;

let dbPromise: Promise<Idb> | null = null;

function openWebDb(): Promise<Idb> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<Idb>((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function webRequest<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return openWebDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        let tx: IDBTransaction;
        try {
          tx = db.transaction(STORE, mode);
        } catch {
          resolve(null);
          return;
        }
        const request = run(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      }),
  );
}

// ---- الموبايل: ملفات ----

type NativeFs = {
  documentDirectory: string | null;
  getInfoAsync: (path: string) => Promise<{ exists: boolean }>;
  makeDirectoryAsync: (path: string, options?: { intermediates?: boolean }) => Promise<void>;
  readAsStringAsync: (path: string) => Promise<string>;
  writeAsStringAsync: (path: string, contents: string) => Promise<void>;
  deleteAsync: (path: string, options?: { idempotent?: boolean }) => Promise<void>;
  readDirectoryAsync: (path: string) => Promise<string[]>;
};

let nativeFsPromise: Promise<NativeFs | null> | null = null;

function nativeFs(): Promise<NativeFs | null> {
  if (nativeFsPromise) return nativeFsPromise;
  nativeFsPromise = (async () => {
    try {
      const mod = (await import("expo-file-system/legacy")) as unknown as NativeFs;
      if (!mod?.documentDirectory) return null;
      const dir = `${mod.documentDirectory}${NATIVE_DIR}/`;
      const info = await mod.getInfoAsync(dir);
      if (!info.exists) await mod.makeDirectoryAsync(dir, { intermediates: true });
      return mod;
    } catch {
      return null;
    }
  })();
  return nativeFsPromise;
}

function fileNameFor(key: string): string {
  // مفاتيح زي `hero:108` بتتحول لاسم ملف آمن.
  return `${encodeURIComponent(key).replace(/%/g, "_")}.json`;
}

async function nativeGet(key: string): Promise<unknown> {
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return null;
  const path = `${fs.documentDirectory}${NATIVE_DIR}/${fileNameFor(key)}`;
  try {
    const info = await fs.getInfoAsync(path);
    if (!info.exists) return null;
    return JSON.parse(await fs.readAsStringAsync(path)) as unknown;
  } catch {
    return null;
  }
}

async function nativeSet(key: string, value: unknown): Promise<boolean> {
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return false;
  const path = `${fs.documentDirectory}${NATIVE_DIR}/${fileNameFor(key)}`;
  try {
    await fs.writeAsStringAsync(path, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

async function nativeDel(key: string): Promise<boolean> {
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return false;
  const path = `${fs.documentDirectory}${NATIVE_DIR}/${fileNameFor(key)}`;
  try {
    await fs.deleteAsync(path, { idempotent: true });
    return true;
  } catch {
    return false;
  }
}

async function nativeKeys(prefix: string): Promise<string[]> {
  const fs = await nativeFs();
  if (!fs?.documentDirectory) return [];
  try {
    const files = await fs.readDirectoryAsync(`${fs.documentDirectory}${NATIVE_DIR}/`);
    return files
      .filter((name) => name.endsWith(".json"))
      .map((name) => {
        try {
          return decodeURIComponent(name.replace(/_/g, "%").replace(/\.json$/, ""));
        } catch {
          return "";
        }
      })
      .filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
}

// ---- الواجهة ----

const isWeb = Platform.OS === "web";

/** بيقرا قيمة متخزنة، أو null لو مش موجودة/التخزين مش متاح. */
export async function getItem<T>(key: string): Promise<T | null> {
  if (isWeb) {
    const value = await webRequest<T>("readonly", (store) => store.get(key) as IDBRequest<T>);
    return value ?? null;
  }
  return (await nativeGet(key)) as T | null;
}

/** بيحفظ قيمة. بيرجع false لو التخزين رفض (سقف/متصفح قديم) من غير ما يرمي. */
export async function setItem(key: string, value: unknown): Promise<boolean> {
  if (isWeb) {
    const result = await webRequest(
      "readwrite",
      (store) => store.put(value, key) as IDBRequest<unknown>,
    );
    // put بيرجع المفتاح اللي اتخزن؛ null معناها إن العملية فشلت.
    return result !== null;
  }
  return nativeSet(key, value);
}

/** بيمسح قيمة. */
export async function removeItem(key: string): Promise<boolean> {
  if (isWeb) {
    const result = await webRequest(
      "readwrite",
      (store) => store.delete(key) as IDBRequest<undefined>,
    );
    return result !== null;
  }
  return nativeDel(key);
}

/** كل المفاتيح اللي بتبدأ بـprefix. */
export async function getKeys(prefix: string): Promise<string[]> {
  if (isWeb) {
    const keys = await webRequest<IDBValidKey[]>(
      "readonly",
      (store) => store.getAllKeys() as IDBRequest<IDBValidKey[]>,
    );
    return (keys ?? []).map(String).filter((key) => key.startsWith(prefix));
  }
  return nativeKeys(prefix);
}

/** مسح كل الكاش المحلي (بيتنفذ لو المستخدم مسح بيانات التطبيق أو طلب ذلك). */
export async function clearAll(): Promise<void> {
  const keys = await getKeys("");
  await Promise.all(keys.map((key) => removeItem(key)));
}

/** مفاتيح تفاصيل الأبطال. */
export const HERO_DETAIL_PREFIX = "hero:";
export const heroDetailKey = (id: string) => `${HERO_DETAIL_PREFIX}${id}`;
