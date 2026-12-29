// src/lib/topImagesPrefetch.ts
//
// تحميل مسبق ذكي لأهم الصور بس: شرائح الكاروسيل (٤) وأول ٢٠ أيقونة بطل.
//
// ليه: المسح الكامل لصور التطبيق (١,١٧٠ صورة، عشرات الميجا) بيبدأ بعد ٨ ثواني
// ويكمّل في الخلفية. اللي بيشوفه المستخدم في أول دقيقة هو الكاروسيل وأول صف
// أبطال، فبننزّلهم بدري (بعد ~٢.٥ ثانية) عشان يظهروا من الملف المحلي بدل
// الشبكة — من غير ما نعطّل الفتح ومفيش أي انتظار للواجهة.
//
// التكلفة المقاسة: ٤ شرائح ≈ ٨٥٠ ك.ب + ٢٠ أيقونة ≈ ٢٦٠ ك.ب ≈ ١.١ م.ب مرة
// واحدة في عمر التثبيت (اللي متخزن بيتخطى).

import { store } from "../store/store";
import { cacheImage, isImageCached } from "./imageCache";

/** عدد أيقونات الأبطال اللي بنحمّلها بدري. */
export const TOP_HERO_ICONS = 20;

interface Entry {
  url: string;
  updatedAt: string | null;
}

function topEntries(): Entry[] {
  const state = store.getState() as unknown as {
    carousel?: { data?: { image_url?: string | null; updated_at?: string | null }[] };
    heroes?: { data?: { image_url?: string | null; updated_at?: string | null }[] };
  };
  const out: Entry[] = [];
  const seen = new Set<string>();
  const push = (url?: string | null, updatedAt?: string | null) => {
    if (typeof url !== "string" || !url || url === "null") return;
    if (!/^https?:\/\//i.test(url) || seen.has(url)) return;
    seen.add(url);
    out.push({ url, updatedAt: updatedAt ?? null });
  };

  for (const slide of state.carousel?.data ?? []) push(slide.image_url, slide.updated_at);
  for (const hero of (state.heroes?.data ?? []).slice(0, TOP_HERO_ICONS)) {
    push(hero.image_url, hero.updated_at);
  }
  return out;
}

/**
 * بتنزّل أهم الصور لو مش متخزنة. بترجع عدد الصور اللي نزلت فعلًا.
 * آمنة للتنادي أكتر من مرة: اللي متخزن بيتخطى.
 */
export async function prefetchTopImages(): Promise<number> {
  const entries = topEntries();
  let downloaded = 0;
  for (const entry of entries) {
    try {
      if (await isImageCached(entry.url, entry.updatedAt)) continue;
      if (await cacheImage(entry.url, { updatedAt: entry.updatedAt, bytesAlreadyUsed: 0 })) {
        downloaded += 1;
      }
    } catch {
      // صورة واحدة فشلت مش مشكلة: الباقي بيكمل، والمسح الكامل بيحاول تاني.
    }
  }
  return downloaded;
}
