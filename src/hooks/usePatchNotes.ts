// تحميل باتش نوتس اللعبة: من URL الموقع (public/data/patch-notes) ولو النت
// مقطوع أو الملف مش موجود بنرجع للنسخة المدمجة جوه التطبيق.
//
// موسم جديد = ملفين + سطر في seasons.json، من غير build جديد.

import { useEffect, useState } from "react";
import { SITE_ORIGIN } from "../config/site";
import { PatchSeason, buildSeasonsFromByHero, buildSeasonsFromChanges } from "../lib/patchNotes";

const BASE = `${SITE_ORIGIN}/data/patch-notes`;

/** النسخة المدمجة: بتشتغل من غير نت ومن أول فتحة. */
const bundledChanges = require("../../assets/data/patch-notes/season-17-changes.json");
const bundledByHero = require("../../assets/data/patch-notes/season-17-by-hero.json");
// موسم ١٦ كان في السيرفر بس مش في النسخة المدمجة، فأول فتحة (أو من غير نت)
// كان بيختفي خالص. بقى مدمج زي ١٧.
const bundledByHero16 = require("../../assets/data/patch-notes/season-16-by-hero.json");

export interface PatchNotesData {
  seasons: PatchSeason[];
  /** لسه بنحاول نجيب أحدث نسخة من الموقع. */
  loading: boolean;
}

function bundledSeasons(): PatchSeason[] {
  const seasons = [
    ...buildSeasonsFromByHero(bundledByHero),
    ...buildSeasonsFromByHero(bundledByHero16),
  ].sort((a, b) => (b.season ?? 0) - (a.season ?? 0));
  return seasons.length > 0 ? seasons : buildSeasonsFromChanges(bundledChanges);
}

let cache: PatchSeason[] | null = null;
let inflight: Promise<PatchSeason[]> | null = null;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return (await response.json()) as unknown;
}

async function fetchSeasons(): Promise<PatchSeason[]> {
  const manifest = (await fetchJson(`${BASE}/seasons.json`)) as { seasons?: unknown };
  const numbers = Array.isArray(manifest?.seasons)
    ? manifest.seasons.map((value) => Number(value)).filter((value) => Number.isFinite(value))
    : [];
  if (numbers.length === 0) throw new Error("empty manifest");
  const loaded = await Promise.all(
    numbers.map(async (season) => {
      try {
        const byHero = await fetchJson(`${BASE}/season-${season}-by-hero.json`);
        const built = buildSeasonsFromByHero(byHero);
        if (built.length > 0) return built;
      } catch {
        // مفيش ملف by-hero للموسم ده — بنجرب الصفوف المسطحة.
      }
      const changes = await fetchJson(`${BASE}/season-${season}-changes.json`);
      return buildSeasonsFromChanges(changes);
    }),
  );
  const merged = loaded.flat();
  if (merged.length === 0) throw new Error("no seasons");
  return merged;
}

/** بيجيب المواسم مرة واحدة ويعيد استخدامها بين الشاشات. */
export function usePatchNotes(): PatchNotesData {
  const [seasons, setSeasons] = useState<PatchSeason[]>(() => cache ?? bundledSeasons());
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    let active = true;
    if (cache) {
      setSeasons(cache);
      setLoading(false);
      return () => {
        active = false;
      };
    }
    inflight =
      inflight ??
      fetchSeasons()
        .then((fetched) => {
          cache = fetched;
          return fetched;
        })
        .finally(() => {
          inflight = null;
        });
    inflight
      .then((fetched) => {
        if (!active) return;
        setSeasons(fetched);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { seasons, loading };
}
