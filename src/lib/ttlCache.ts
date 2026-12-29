// src/lib/ttlCache.ts
//
// كاش بوقت صلاحية للجداول اللي مالهاش رقم نسخة على السيرفر.
//
// المحتوى اللي عليه trigger/نسخة (أبطال، معدات، تعويذات…) بيتحكم فيه
// content_versions، ومابيتنزّلش غير لما يتغير. لكن فيه جداول مالهاش نسخة
// (tier_lists، hero_counter_guides) وأرقام لحظية (شارة الفريق) — دي بتتقرا
// بوقت صلاحية قصير بدل ما تتنزّل مع كل فتحة شاشة.

import { readCache, saveCache } from "./offlineCache";
import { dedupeFetch } from "./fetchGateway";

interface Entry<T> {
  at: number;
  data: T;
}

/** قراءة من الكاش لو لسه في المدة، وإلا null. */
export async function readTtl<T>(key: string, ttlMs: number): Promise<T | null> {
  const entry = await readCache<Entry<T>>(`ttl:${key}`);
  if (!entry || typeof entry.at !== "number") return null;
  if (Date.now() - entry.at > ttlMs) return null;
  return entry.data;
}

/** حفظ قيمة بوقت قراءتها. */
export async function writeTtl<T>(key: string, data: T): Promise<void> {
  await saveCache<Entry<T>>(`ttl:${key}`, { at: Date.now(), data });
}

/**
 * قراءة بمدة صلاحية: بترجع الكاش لو لسه صالح، وإلا بتنادي `load` مرة واحدة
 * (والنداءات المتزامنة بتستنى نفس الطلب) وتحفظ الناتج.
 */
export async function cachedFetch<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
): Promise<T> {
  const hit = await readTtl<T>(key, ttlMs);
  if (hit !== null) return hit;
  return dedupeFetch(`ttl:${key}`, async () => {
    const data = await load();
    await writeTtl(key, data);
    return data;
  });
}
