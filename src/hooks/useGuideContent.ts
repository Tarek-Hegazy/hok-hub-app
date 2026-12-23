// src/hooks/useGuideContent.ts
//
// بيقرا محتوى «دليل اللاعب» (الأدلة التفصيلية) من الموقع
// (public/data/guides/guide.json) وبيحفظه في
// التخزين، ولو مفيش نت بيرجع للنسخة المدمجة — نفس أسلوب الباتش نوتس:
// تعديل المحتوى = كوميت واحد، من غير build جديد.

import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SITE_ORIGIN } from "../config/site";
import {
  BUNDLED_GUIDE,
  GuideContent,
  normalizeGuideContent,
} from "../lib/guideContent";

const CACHE_KEY = "hokhub:guide-content:v3";
const URL = `${SITE_ORIGIN}/data/guides/guide.json`;

let memory: GuideContent | null = null;
let inflight: Promise<GuideContent | null> | null = null;

async function readCache(): Promise<GuideContent | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? normalizeGuideContent(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

async function fetchRemote(): Promise<GuideContent | null> {
  try {
    const response = await fetch(URL, { headers: { accept: "application/json" } });
    if (!response.ok) return null;
    const parsed = normalizeGuideContent(await response.json());
    if (parsed) await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
    return parsed;
  } catch {
    return null;
  }
}

export function useGuideContent(): { content: GuideContent; loading: boolean } {
  const [content, setContent] = useState<GuideContent>(() => memory ?? BUNDLED_GUIDE);
  const [loading, setLoading] = useState(memory === null);

  useEffect(() => {
    let active = true;
    if (memory) {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    inflight =
      inflight ??
      (async () => {
        const cached = await readCache();
        if (cached) {
          memory = cached;
          return cached;
        }
        const remote = await fetchRemote();
        if (remote) memory = remote;
        return remote;
      })().finally(() => {
        inflight = null;
      });
    inflight
      .then((result) => {
        if (!active || !result) return;
        setContent(result);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { content, loading };
}
