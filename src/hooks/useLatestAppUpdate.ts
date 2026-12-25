// src/hooks/useLatestAppUpdate.ts
//
// آخر تحديث منشور في جدول public.app_updates — اللي بيتبعت منه إشعار
// «فيه تحديث جديد» (شوف docs/app-updates.md).
//
// القراءة عامة (RLS بتسمح بالقراءة للكل)، والنتيجة بتتحفظ محليًا عشان تبان
// أوفلاين. لو الجدول لسه مش موجود أو الشبكة فشلت، الهوك بيرجع null بهدوء
// والشاشة بتشتغل عادي من غير البلوك.

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { getItem, setItem } from "../lib/offlineStore";

const CACHE_KEY = "app:latest-update";

export interface AppUpdate {
  version: string;
  title: string;
  points: string[];
  publishedAt: string | null;
}

let memory: AppUpdate | null = null;

function normalize(value: unknown): AppUpdate | null {
  const row = value as Record<string, unknown> | null;
  if (!row || typeof row.title_ar !== "string" || !row.title_ar.trim()) return null;
  const points = Array.isArray(row.points_ar)
    ? row.points_ar.map((point) => String(point).trim()).filter(Boolean)
    : [];
  return {
    version: typeof row.version === "string" ? row.version : "",
    title: row.title_ar.trim(),
    points,
    publishedAt: typeof row.published_at === "string" ? row.published_at : null,
  };
}

export function useLatestAppUpdate(): AppUpdate | null {
  const [update, setUpdate] = useState<AppUpdate | null>(memory);

  useEffect(() => {
    let active = true;
    if (memory)
      return () => {
        active = false;
      };

    (async () => {
      // الكاش الأول عشان البلوك يبان فورًا في الفتحة التانية.
      const cached = await getItem<AppUpdate>(CACHE_KEY);
      if (active && cached) {
        memory = cached;
        setUpdate(cached);
      }
      try {
        const { data, error } = await supabase
          .from("app_updates")
          .select("version, title_ar, points_ar, published_at")
          .order("published_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) return;
        const parsed = normalize(data);
        if (!parsed) return;
        memory = parsed;
        if (active) setUpdate(parsed);
        void setItem(CACHE_KEY, parsed);
      } catch {
        // أوفلاين أو الجدول لسه مش موجود — الكاش كفاية.
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return update;
}
