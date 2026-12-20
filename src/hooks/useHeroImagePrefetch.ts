// src/hooks/useHeroImagePrefetch.ts
//
// تنزيل صور التطبيق للاستخدام أوفلاين، بالترتيب:
// 1) صور الكاروسيل (الرئيسية) — أول حاجة، عشان الرئيسية تفتح كاملة أوفلاين.
// 2) صور قايمة الأبطال (128×128، ~٢.٦ ميجا للـ١٢٠ بطل).
// 3) صور تفاصيل الأبطال (1275×718، ~١٥ ميجا) — في الخلفية على دفعات صغيرة.
// 4) صور المعدات والأركان والتعويذات والشعارات — في الخلفية برضه.
//
// القواعد: بتوقف لو النت قطع، مش بتنزّل اللي متخزن، وبتوقف عند سقف الأمان (١ جيجا).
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
  // تفاصيل الأبطال (فيها المهارات وصورها) — بتتجاب من الـprefetch وبتتحفظ
  // محليًا، ودي مصدر صور المهارات.
  const heroDetails = useSelector((state: RootState) => state.heroes.details);
  const carousel = useSelector((state: RootState) => state.carousel.data);
  // صور باقي الأقسام: بتتنزّل في الخلفية برضه عشان تبقى أوفلاين.
  const equipment = useSelector((state: RootState) => state.equipment.data);
  const talents = useSelector((state: RootState) => state.talents.data);
  const spells = useSelector((state: RootState) => state.spells.data);
  const emblems = useSelector((state: RootState) => state.emblems.data);
  const isConnected = useNetworkStatus();
  const running = useRef(false);
  const sectionRunning = useRef(false);
  const connectedRef = useRef(isConnected);
  connectedRef.current = isConnected;
  const heroesRef = useRef(heroes);
  heroesRef.current = heroes;
  const carouselRef = useRef(carousel);
  carouselRef.current = carousel;
  const sectionImagesRef = useRef<{ url: string; updatedAt: string | null }[]>([]);
  // عدد الأبطال اللي تفاصيلهم وصلت — رقم بسيط يقدر يتحط في مصفوفة الاعتماديات
  // (التعبير المباشر كان بيخلي eslint مش قادر يتحقق منه).
  const heroDetailsCount = Object.keys(heroDetails).length;
  const heroDetailsRef = useRef(heroDetails);
  heroDetailsRef.current = heroDetails;
  const rawSectionImages: { url: string | null; updatedAt: string | null }[] = [
    ...equipment.map((item) => ({ url: item.image_url, updatedAt: item.updated_at ?? null })),
    ...talents.map((item) => ({ url: item.icon_url, updatedAt: item.updated_at ?? null })),
    ...spells.map((item) => ({ url: item.image_url, updatedAt: item.updated_at ?? null })),
    ...emblems.map((item) => ({ url: item.icon_url, updatedAt: item.updated_at ?? null })),
  ];
  sectionImagesRef.current = rawSectionImages.filter(
    (item): item is { url: string; updatedAt: string | null } => !!item.url && item.url !== "null",
  );

  useEffect(() => {
    if (isConnected === false || running.current) return;
    if (heroes.length === 0 && carousel.length === 0 && sectionImagesRef.current.length === 0)
      return;
    running.current = true;
    let cancelled = false;
    const online = () => connectedRef.current !== false;

    (async () => {
      try {
        // تأجيل البداية: التنزيل ده بيمشي في الخلفية بعد الفتح وبياخد ~١٥ ميجا
        // من صور تفاصيل الأبطال. كان بيبدأ فورًا فيزوّد وقت الفتح ويحارق CPU
        // على الموبايل، فبنستنى لحد ما أول شاشة تستقر.
        await new Promise((resolve) => setTimeout(resolve, 8000));
        if (cancelled) return;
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
          .map((hero) => ({
            url: hero.full_image_url as string,
            updatedAt: hero.updated_at ?? null,
          }));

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

        // المرحلة ٤: صور المهارات من تفاصيل الأبطال. دي اللي كانت ناقصة
        // أوفلاين (المهارات كانت بتطلع الصورة الافتراضية).
        const skillImages: { url: string; updatedAt: string | null }[] = [];
        for (const detail of Object.values(heroDetailsRef.current)) {
          for (const skill of detail?.skills ?? []) {
            if (skill.image_url) {
              skillImages.push({
                url: skill.image_url,
                updatedAt: (detail.updated_at as string | null) ?? null,
              });
            }
          }
        }
        for (let index = 0; index < skillImages.length; index += BATCH) {
          if (cancelled || !online() || used >= MAX_TOTAL_BYTES) break;
          for (const item of skillImages.slice(index, index + BATCH)) {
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
          ...sectionImagesRef.current.map((item) => item.url),
          ...skillImages.map((item) => item.url),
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
  }, [isConnected, heroes.length, carousel.length, heroDetailsCount]);

  // صور المعدات والأركان والتعويذات والشعارات: مسار مستقل، عشان بياناتها
  // بتوصل بعد الأبطال فمايتوهش دورها لو اللفة بدأت من غيرها.
  useEffect(() => {
    if (isConnected === false || sectionRunning.current) return;
    const items = sectionImagesRef.current;
    if (items.length === 0) return;
    sectionRunning.current = true;
    let cancelled = false;
    const online = () => connectedRef.current !== false;
    void (async () => {
      try {
        let used = await getImageCacheBytes();
        for (let index = 0; index < items.length; index += BATCH) {
          if (cancelled || !online() || used >= MAX_TOTAL_BYTES) break;
          for (const item of items.slice(index, index + BATCH)) {
            if (cancelled || !online()) break;
            if (await isImageCached(item.url, item.updatedAt)) continue;
            if (await cacheImage(item.url, { updatedAt: item.updatedAt, bytesAlreadyUsed: used })) {
              used = await getImageCacheBytes();
            }
          }
          await new Promise((resolve) => setTimeout(resolve, GAP_MS));
        }
      } finally {
        sectionRunning.current = false;
      }
    })();
    return () => {
      cancelled = true;
      sectionRunning.current = false;
    };
  }, [isConnected, equipment.length, talents.length, spells.length, emblems.length]);
}
