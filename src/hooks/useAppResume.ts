// src/hooks/useAppResume.ts
//
// الرجوع من الخلفية: تحت ١٠ دقايق بنرجّع المستخدم لنفس الشاشة اللي كان واقف
// عليها (مفيش أي reset للستاك) ونطلّع بانر «جاري إعادة الاتصال». فوق ١٠ دقايق
// بنفضّي الحالة ونفتح من الأول.

import { useEffect, useRef, useState } from "react";
import { BACKGROUND_RESET_MS, subscribeAppState } from "../lib/appLifecycle";

export function useAppResume(onLongAway: () => void) {
  const [resuming, setResuming] = useState(false);
  const hiddenAt = useRef<number | null>(null);

  useEffect(
    () =>
      subscribeAppState((state) => {
        if (state === "background" || state === "inactive") {
          if (hiddenAt.current === null) hiddenAt.current = Date.now();
          setResuming(false);
          return;
        }
        if (state !== "active" || hiddenAt.current === null) return;
        const away = Date.now() - hiddenAt.current;
        hiddenAt.current = null;
        if (away >= BACKGROUND_RESET_MS) {
          onLongAway();
          return;
        }
        setResuming(true);
      }),
    [onLongAway],
  );

  useEffect(() => {
    if (!resuming) return;
    const timer = setTimeout(() => setResuming(false), 2600);
    return () => clearTimeout(timer);
  }, [resuming]);

  return { resuming };
}
