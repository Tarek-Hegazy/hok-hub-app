// src/lib/firstRunImages.ts
//
// صور «أول فتحة»: بننزّل صور القوايم الأساسية (كاروسيل + أبطال + معدات +
// أركانا + تعويذات + شعارات + صورة البروفايل) ورا شاشة التحميل الأولى، عشان
// التطبيق يبقى كامل أوفلاين بعد أول فتحة. صور تفاصيل الأبطال الكبيرة
// (١٥ ميجا) والمهارات بتكمّل في الخلفية في `useHeroImagePrefetch` — ممنوع
// نحبس المستخدم عشانها. صور السكنز مش بتتنزّل خالص (أونلاين بس).

import { store } from "../store/store";
import { cacheImage, getImageCacheBytes, isImageCached, MAX_TOTAL_BYTES } from "./imageCache";

type Entry = { url: string; updatedAt: string | null };

/** عدد الصور اللي بتتنزّل بالتوازي — صغير عشان ما يزاحمش أي صورة ظاهرة. */
const CONCURRENCY = 4;

function collect(): Entry[] {
  const state = store.getState() as unknown as {
    carousel?: { data?: { image_url?: string | null; updated_at?: string | null }[] };
    heroes?: { data?: { image_url?: string | null; updated_at?: string | null }[] };
    equipment?: { data?: { image_url?: string | null; updated_at?: string | null }[] };
    talents?: { data?: { icon_url?: string | null; updated_at?: string | null }[] };
    spells?: { data?: { image_url?: string | null; updated_at?: string | null }[] };
    emblems?: { data?: { icon_url?: string | null; updated_at?: string | null }[] };
    profile?: { profile?: { avatar_url?: string | null } | null };
  };
  const entries: Entry[] = [];
  const seen = new Set<string>();
  const push = (url?: string | null, updatedAt?: string | null) => {
    if (typeof url !== "string" || !url || url === "null") return;
    if (!/^https?:\/\//i.test(url)) return;
    if (seen.has(url)) return;
    seen.add(url);
    entries.push({ url, updatedAt: updatedAt ?? null });
  };

  for (const item of state.carousel?.data ?? []) push(item.image_url, item.updated_at);
  for (const hero of state.heroes?.data ?? []) push(hero.image_url, hero.updated_at);
  for (const item of state.equipment?.data ?? []) push(item.image_url, item.updated_at);
  for (const item of state.talents?.data ?? []) push(item.icon_url, item.updated_at);
  for (const item of state.spells?.data ?? []) push(item.image_url, item.updated_at);
  for (const item of state.emblems?.data ?? []) push(item.icon_url, item.updated_at);
  push(state.profile?.profile?.avatar_url, null);

  return entries;
}

/**
 * بتنزّل صور القوايم الأساسية للكاش المحلي. بترجع عدد الصور اللي اتنزّلت
 * فعلًا. بتحترم سقف الكاش وبتتخطى اللي متخزن بالفعل.
 */
export async function prefetchFirstRunImages(): Promise<number> {
  const entries = collect();
  if (entries.length === 0) return 0;

  let used = await getImageCacheBytes();
  if (used >= MAX_TOTAL_BYTES) return 0;

  let downloaded = 0;
  for (let index = 0; index < entries.length; index += CONCURRENCY) {
    if (used >= MAX_TOTAL_BYTES) break;
    const batch = entries.slice(index, index + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (entry) => {
        if (await isImageCached(entry.url, entry.updatedAt)) return false;
        return cacheImage(entry.url, {
          updatedAt: entry.updatedAt,
          bytesAlreadyUsed: used,
        });
      }),
    );
    const added = results.filter(Boolean).length;
    if (added > 0) {
      downloaded += added;
      used = await getImageCacheBytes();
    }
  }
  return downloaded;
}
