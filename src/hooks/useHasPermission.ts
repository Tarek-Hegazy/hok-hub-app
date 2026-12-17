// src/hooks/useHasPermission.ts
//
// الهوك اللي أي شاشة بتستخدمه عشان تخفي/تظهر زرار تعديل أو أي حاجة متحكم فيها.
// الافتراضي مقفول لحد ما السيرفر يرد، والأدمن دايمًا true.

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { resolvePermission } from "../services/permissions";

export default function useHasPermission(key: string | null | undefined): boolean {
  const accountType = useSelector(
    (state: RootState) => state.profile.profile?.account_type ?? null,
  );
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!key) {
      setAllowed(false);
      return () => {
        alive = false;
      };
    }
    void resolvePermission(accountType, key).then((value) => {
      if (alive) setAllowed(value);
    });
    return () => {
      alive = false;
    };
  }, [key, accountType]);

  return allowed;
}
