// src/components/shared/TurnstileWidget.tsx
//
// Cloudflare Turnstile على الويب. المفتاح بييجي من البيئة، ولو مش موجود
// الكومبوننت مابيعرضش أي حاجة والـ token بيفضل null — يعني التطبيق شغال عادي
// لحد ما المفتاح يتحط، ومفيش أي كسر في تسجيل الدخول أو إنشاء الحساب.
//
// المفتاح: EXPO_PUBLIC_TURNSTILE_SITE_KEY (إكسبو بتحقنه وقت البناء على الويب).
// VITE_TURNSTILE_SITE_KEY مقروء كاسم بديل، بس إكسبو مش بيحقق المتغير ده.

import React, { useEffect, useRef } from "react";
import { Platform, View } from "react-native";

const SITE_KEY = String(
  (process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ??
    (process.env as Record<string, string | undefined>).VITE_TURNSTILE_SITE_KEY ??
    ""),
).trim();

export const isCaptchaEnabled = Platform.OS === "web" && SITE_KEY.length > 0;

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const loadScript = () =>
  new Promise<void>((resolve) => {
    if (typeof document === "undefined") {
      resolve();
      return;
    }
    if ((window as any).turnstile) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      return;
    }
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });

interface Props {
  /** بيتنادى بالتوكن لما المستخدم يخلص التحدي، وnull لو انتهت صلاحيته أو فشل. */
  onToken: (token: string | null) => void;
  /** وضع الثيم عشان الويدجت يتماشى مع الشاشة. */
  themeMode?: "light" | "dark";
  /** تغييره بيمسح الويدجت ويولّد واحد جديد (بعد إرسال فاشل مثلًا). */
  resetKey?: number;
}

export default function TurnstileWidget({ onToken, themeMode = "dark", resetKey = 0 }: Props) {
  const containerRef = useRef<any>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isCaptchaEnabled) {
      onToken(null);
      return;
    }
    let alive = true;
    void loadScript().then(() => {
      if (!alive || !containerRef.current) return;
      const turnstile = (window as any).turnstile;
      if (!turnstile) return;
      if (widgetIdRef.current) {
        try {
          turnstile.remove(widgetIdRef.current);
        } catch {
          // الويدجت اتشال خلاص
        }
      }
      widgetIdRef.current = turnstile.render(containerRef.current, {
        sitekey: SITE_KEY,
        theme: themeMode,
        language: "ar",
        callback: (token: string) => onToken(token),
        "expired-callback": () => onToken(null),
        "error-callback": () => onToken(null),
      });
    });
    return () => {
      alive = false;
      const turnstile = (window as any).turnstile;
      if (turnstile && widgetIdRef.current) {
        try {
          turnstile.remove(widgetIdRef.current);
        } catch {
          // خلاص
        }
        widgetIdRef.current = null;
      }
    };
  }, [resetKey, themeMode]);

  if (!isCaptchaEnabled) return null;
  return <View ref={containerRef} style={{ minHeight: 66, marginBottom: 10 }} />;
}
