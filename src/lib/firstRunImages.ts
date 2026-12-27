// src/lib/firstRunImages.ts
//
// صور «أول فتحة»: بننزّل صور كل قسم على حدة، وبنبلّغ عن التقدّم لكل صورة،
// عشان شاشة التحميل الأولى تقدر تعرض شريط تقدّم حقيقي واسم القسم اللي بينزل.
//
// القواعد:
// - صور السكنز مش بتتنزّل خالص (أونلاين بس).
// - اللي متخزن بيتخطّى فورًا، فالفتحة اللي بعد قفل مفاجئ بتكمّل من مكانها.
// - بتحترم سقف كاش الصور (١ جيجا).

import { store } from "../store/store";
import { cacheImage, getImageCacheBytes, isImageCached, MAX_TOTAL_BYTES } from "./imageCache";

export type ImageSection =
  | "carousel"
  | "heroes"
  | "heroFull"
  | "skills"
  | "equipment"
  | "arcana"
  | "spells"
  | "emblems"
  | "profile";

type Entry = { url: string; updatedAt: string | null };

/** عدد الصور اللي بتتنزّل بالتوازي. */
const CONCURRENCY = 4;

type AnyRow = { image_url?: string | null; icon_url?: string | null; updated_at?: string | null };

function entriesFor(section: ImageSection): Entry[] {
  const state = store.getState() as unknown as {
    carousel?: { data?: AnyRow[] };
    heroes?: {
      data?: AnyRow[];
      details?: Record<
        string,
        {
          updated_at?: string | null;
          // أيقونة المهارة في الداتا اسمها skillIcon (روابط Camp)، ومفيش حقل
          // اسمه image_url — القراءة منه كانت بترجّع صفر صور، فمهارات الأبطال
          // ماكانتش بتتحفظ أصلًا وأوفلاين كانت بتطلع من غير أيقونات (٢٧ ديسمبر).
          skills?: { image_url?: string | null; skillIcon?: string | null }[];
        }
      >;
    };
    equipment?: { data?: AnyRow[] };
    talents?: { data?: AnyRow[] };
    spells?: { data?: AnyRow[] };
    emblems?: { data?: AnyRow[] };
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

  switch (section) {
    case "carousel":
      for (const item of state.carousel?.data ?? []) push(item.image_url, item.updated_at);
      break;
    case "heroes":
      for (const hero of state.heroes?.data ?? []) push(hero.image_url, hero.updated_at);
      break;
    case "heroFull":
      for (const hero of state.heroes?.data ?? []) {
        push((hero as { full_image_url?: string | null }).full_image_url, hero.updated_at);
      }
      break;
    case "skills": {
      const details = state.heroes?.details ?? {};
      for (const detail of Object.values(details)) {
        for (const skill of detail?.skills ?? []) {
          push(skill.skillIcon ?? skill.image_url, detail?.updated_at ?? null);
        }
      }
      break;
    }
    case "equipment":
      for (const item of state.equipment?.data ?? []) push(item.image_url, item.updated_at);
      break;
    case "arcana":
      for (const item of state.talents?.data ?? []) push(item.icon_url, item.updated_at);
      break;
    case "spells":
      for (const item of state.spells?.data ?? []) push(item.image_url, item.updated_at);
      break;
    case "emblems":
      for (const item of state.emblems?.data ?? []) push(item.icon_url, item.updated_at);
      break;
    case "profile":
      push(state.profile?.profile?.avatar_url, null);
      break;
  }
  return entries;
}

/** عدد صور القسم (بيتستخدم لحساب إجمالي الشريط قبل التنزيل). */
export function imageSectionCount(section: ImageSection): number {
  return entriesFor(section).length;
}

/**
 * بتنزّل صور قسم واحد. `onProgress(done, total)` بتتنادى بعد كل صورة.
 * بترجع عدد الصور اللي اتنزّلت فعلًا (اللي كانت متخزنة مش بتتحسب).
 */
export async function prefetchImageSection(
  section: ImageSection,
  onProgress?: (done: number, total: number) => void,
): Promise<number> {
  const entries = entriesFor(section);
  const total = entries.length;
  if (total === 0) {
    onProgress?.(0, 0);
    return 0;
  }

  let used = await getImageCacheBytes();
  let downloaded = 0;
  let done = 0;

  for (let index = 0; index < entries.length; index += CONCURRENCY) {
    const batch = entries.slice(index, index + CONCURRENCY);
    if (used < MAX_TOTAL_BYTES) {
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
    done = Math.min(entries.length, index + batch.length);
    onProgress?.(done, total);
  }

  return downloaded;
}
