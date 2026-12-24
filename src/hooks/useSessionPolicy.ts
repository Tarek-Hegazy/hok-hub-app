// src/hooks/useSessionPolicy.ts
//
// سياسة الجلسة: مفيش PIN ولا بصمة ولا أي قفل محلي — القفل الوحيد هو خروج
// تلقائي بعد ٩٠ يوم من غير فتح للتطبيق. بنسجّل «آخر فتح» محليًا كل مرة،
// وأول ما التطبيق يفتح بنقارن: لو عدّى ٩٠ يوم بنسجّل خروج.
//
// المقارنة بتحصل قبل أي حاجة تانية، وبتشتغل أوفلاين كمان (المقارنة محلية).

import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { supabase } from "../lib/supabaseClient";
import { getItem, setItem } from "../lib/offlineStore";

const LAST_OPEN_KEY = "session:last-open";
/** ٩٠ يوم بالملي ثانية. */
export const INACTIVITY_LIMIT_MS = 90 * 24 * 60 * 60 * 1000;

async function readLastOpen(): Promise<number | null> {
  if (Platform.OS === "web") {
    try {
      const raw = window.localStorage.getItem(LAST_OPEN_KEY);
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  }
  const stored = await getItem<number>(LAST_OPEN_KEY);
  return typeof stored === "number" ? stored : null;
}

async function writeLastOpen(ts: number) {
  if (Platform.OS === "web") {
    try {
      window.localStorage.setItem(LAST_OPEN_KEY, String(ts));
      return;
    } catch {
      return;
    }
  }
  void setItem(LAST_OPEN_KEY, ts);
}

export default function useSessionPolicy(hasSession: boolean) {
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current || !hasSession) return;
    checked.current = true;
    void (async () => {
      const now = Date.now();
      const lastOpen = await readLastOpen();
      if (lastOpen && now - lastOpen > INACTIVITY_LIMIT_MS) {
        // عدّى ٩٠ يوم من غير فتح: خروج. بنسجّل الفتح الحالي بعد الخروج عشان
        // مايفضلش يسجّل خروج كل مرة.
        // قبل الخروج: نفكّ توكن الإشعارات بتاع الجهاز عن الحساب.
        const { unbindDeviceTokenForCurrentUser } = await import("../lib/pushRegistration");
        await unbindDeviceTokenForCurrentUser().catch(() => undefined);
        await supabase.auth.signOut().catch(() => {});
      }
      await writeLastOpen(now);
    })();
  }, [hasSession]);
}
