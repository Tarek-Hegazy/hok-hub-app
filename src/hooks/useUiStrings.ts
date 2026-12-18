// src/hooks/useUiStrings.ts
//
// بيرجّع نصوص الواجهة مدموجة مع الافتراضي اللي في الكود: أي مفتاح مش موجود
// في الجدول (أو الجدول نفسه مش موجود) بيفضل على نصه الأصلي.

import { useEffect, useState } from "react";
import { fetchUiStrings } from "../services/uiStrings";

export default function useUiStrings(defaults: Record<string, string>): Record<string, string> {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const signature = Object.keys(defaults).sort().join("|");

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
  }, [signature]);

  return { ...defaults, ...overrides };
}
