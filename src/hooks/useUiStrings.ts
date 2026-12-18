// src/hooks/useUiStrings.ts
//
// بيرجّع نصوص الواجهة مدموجة مع الافتراضي اللي في الكود: أي مفتاح مش موجود
// في الجدول (أو الجدول نفسه مش موجود) بيفضل على نصه الأصلي.

import { useEffect, useState } from "react";
import { fetchUiStrings } from "../services/uiStrings";
import { subscribeContent } from "../lib/contentRefresh";

export default function useUiStrings(defaults: Record<string, string>): Record<string, string> {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  // بيتغيّر لما الأدمن يعدّل نص في ui_strings (عبر قناة الريل تايم).
  const [refreshKey, setRefreshKey] = useState(0);
  const signature = Object.keys(defaults).sort().join("|");

  useEffect(() => subscribeContent("strings", () => setRefreshKey((key) => key + 1)), []);

  useEffect(() => {
    let alive = true;
    void fetchUiStrings().then((rows) => {
      if (!alive) return;
      const next: Record<string, string> = {};
      for (const row of rows) {
        if (typeof row.value_ar === "string" && row.value_ar.trim()) next[row.key] = row.value_ar;
      }
      setOverrides(next);
    });
    return () => {
      alive = false;
    };
  }, [signature, refreshKey]);

  return { ...defaults, ...overrides };
}
