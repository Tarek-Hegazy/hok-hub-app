// src/hooks/usePermissionMap.ts
//
// نسخة بالجملة من useHasPermission: بتحل مجموعة مفاتيح مرة واحدة، عشان شاشة
// فيها عشر كروت ما تعملش عشر رحلات للسيرفر. القيمة undefined = لسه بتتحل،
// وأي مفتاح مش موجود في الكتالوج بيرجع false (fail-closed) — قبل كده كان
// بيرجع true، فأي مفتاح غلط أو كتالوج ما اتحمّلش كان بيفتح الشاشات لناس غلط.

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { permissionKeyExists, resolvePermission } from "../services/permissions";

export default function usePermissionMap(keys: string[]): Record<string, boolean> {
  const accountType = useSelector(
    (state: RootState) => state.profile.profile?.account_type ?? null,
  );
  const [map, setMap] = useState<Record<string, boolean>>({});
  const signature = keys.join("|");

  useEffect(() => {
    let alive = true;
    const unique = Array.from(new Set(signature.split("|").filter(Boolean)));
    void (async () => {
      const [exists, values] = await Promise.all([
        Promise.all(unique.map((key) => permissionKeyExists(key))),
        Promise.all(unique.map((key) => resolvePermission(accountType, key))),
      ]);
      if (!alive) return;
      const next: Record<string, boolean> = {};
      unique.forEach((key, index) => {
        next[key] = exists[index] ? values[index] : false;
      });
      setMap(next);
    })();
    return () => {
      alive = false;
    };
  }, [signature, accountType]);

  return map;
}
