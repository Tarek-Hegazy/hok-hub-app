// src/hooks/useHeroImagePrefetch.ts
//
// تنزيل صور التطبيق للاستخدام أوفلاين، بالترتيب:
// 1) صور الكاروسيل (الرئيسية) — أول حاجة، عشان الرئيسية تفتح كاملة أوفلاين.
// 2) صور قايمة الأبطال (128×128، ~٢.٦ ميجا للـ١٢٠ بطل).
// 3) صور تفاصيل الأبطال (1275×718، ~١٥ ميجا) — في الخلفية على دفعات صغيرة.
//
// القواعد: بتوقف لو النت قطع، مش بتنزّل اللي متخزن، وبتوقف عند السقف (٢٥ ميجا).
// ولو رابط صورة اتغيّر أو `updated_at` بتاعها اتغيّر، بتنزّلها تاني وبتشيل القديمة.
// صور السكنز مش بتتنزّل خالص — دي أونلاين بس.

import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { useNetworkStatus } from "./useNetworkStatus";
import {
  cacheImage,
  evictImage,
  getImageCacheBytes,
  isImageCached,
  MAX_TOTAL_BYTES,
} from "../lib/imageCache";
import { getItem, setItem } from "../lib/offlineStore";

/** عدد الصور في الدفعة الواحدة في مرحلة التفاصيل. */
const BATCH = 3;
/** مهلة بين الدفعات عشان ما نزاحمش أي صورة ظاهرة. */
const GAP_MS = 400;
/** قايمة الروابط اللي نزّلناها آخر مرة — عشان نعرف نشيل اللي اتغيّر. */
const KNOWN_URLS_KEY = "imgknown:heroes";

export function useHeroImagePrefetch() {
  const heroes = useSelector((state: RootState) => state.heroes.data);
  const carousel = useSelector((state: RootState) => state.carousel.data);
  const isConnected = useNetworkStatus();
  const running = useRef(false);
  const connectedRef = useRef(isConnected);
  connectedRef.current = isConnected;
  const heroesRef = useRef(heroes);
  heroesRef.current = heroes;
  const carouselRef = useRef(carousel);
  carouselRef.current = carousel;

  useEffect(() => {
    if (isConnected === false || running.current) return;
    if (heroes.length === 0 && carousel.length === 0) return;
    running.current = true;
    let cancelled = false;
    const online = () => connectedRef.current !== false;

    (async () => {
      try {
        let used = await getImageCacheBytes();

        // المرحلة ١: صور الكاروسيل.
        for (const item of carouselRef.current) {
          if (cancelled || !online() || used >= MAX_TOTAL_BYTES) break;
          const url = item.image_url;
          if (!url || (await isImageCached(url, item.updated_at))) continue;
          if (await cacheImage(url, { updatedAt: item.updated_at, bytesAlreadyUsed: used })) {
            used = await getImageCacheBytes();
          }
        }

        // المرحلة ٢: صور قايمة الأبطال.
        for (const hero of heroesRef.current) {
          if (cancelled || !online() || used >= MAX_TOTAL_BYTES) break;
          const url = hero.image_url;
          if (!url || (await isImageCached(url, hero.updated_at))) continue;
          if (await cacheImage(url, { updatedAt: hero.updated_at, bytesAlreadyUsed: used })) {
            used = await getImageCacheBytes();
          }
        }

        // المرحلة ٣: صور تفاصيل الأبطال، دفعات صغيرة.
        const fullImages: { url: string; updatedAt: string | null }[] = heroesRef.current
          .filter((hero) => !!hero.full_image_url)
          .map((hero) => ({ url: hero.full_image_url as string, updatedAt: hero.updated_at ?? null }));

        for (let index = 0; index < fullImages.length; index += BATCH) {
          if (cancelled || !online() || used >= MAX_TOTAL_BYTES) break;
          for (const item of fullImages.slice(index, index + BATCH)) {
            if (cancelled || !online()) break;
            if (await isImageCached(item.url, item.updatedAt)) continue;
            if (await cacheImage(item.url, { updatedAt: item.updatedAt, bytesAlreadyUsed: used })) {
              used = await getImageCacheBytes();
            }
          }
          await new Promise((resolve) => setTimeout(resolve, GAP_MS));
        }

        // تنضيف: أي صورة كنا نزّلناها وبقت مش مستخدمة (الرابط اتغيّر أو
        // البطل اتشال) بتتشال من الكاش.
        const referenced = new Set<string>([
          ...carouselRef.current.map((item) => item.image_url).filter(Boolean),
          ...heroesRef.current.map((hero) => hero.image_url).filter(Boolean),
          ...fullImages.map((item) => item.url),
        ] as string[]);
        const previous = (await getItem<string[]>(KNOWN_URLS_KEY)) ?? [];
        for (const oldUrl of previous) {
          if (!referenced.has(oldUrl)) await evictImage(oldUrl);
        }
        await setItem(KNOWN_URLS_KEY, Array.from(referenced));
      } finally {
        running.current = false;
      }
    })();

    return () => {
      cancelled = true;
      running.current = false;
    };
  }, [isConnected, heroes.length, carousel.length]);
}
