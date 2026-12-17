// src/components/admin/PermissionGate.tsx
//
// بيعرض اللي جواه بس لو نوع الحساب عنده المفتاح. بيستخدم useHasPermission
// (اللي بيرجع false لحد ما السيرفر يرد)، فمفيش زرار بيظهر بالغلط.

import React from "react";
import useHasPermission from "../../hooks/useHasPermission";

interface Props {
  permissionKey: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export default function PermissionGate({ permissionKey, children, fallback = null }: Props) {
  const allowed = useHasPermission(permissionKey);
  return <>{allowed ? children : fallback}</>;
}
