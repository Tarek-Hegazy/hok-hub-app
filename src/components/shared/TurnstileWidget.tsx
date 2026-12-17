// src/components/shared/TurnstileWidget.tsx
//
// Cloudflare Turnstile على الويب. المفتاح بييجي من البيئة، ولو مش موجود
// الكومبوننت مابيعرضش أي حاجة والـ token بيفضل null — يعني التطبيق شغال عادي
// لحد ما المفتاح يتحط، ومفيش أي كسر في تسجيل الدخول أو إنشاء الحساب.
//
// المفتاح في src/config/captcha.ts (مفتاح عام)، وبيتغيّر من
// EXPO_PUBLIC_TURNSTILE_SITE_KEY وقت البناء لو حبيت.

import React, { useEffect, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { TURNSTILE_SITE_KEY } from "../../config/captcha";

const SITE_KEY = TURNSTILE_SITE_KEY;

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
  // الويدجت بيتمركز أفقيًا جوه عمود الفورم، ومسافة فوقه عشان مايلزقش في
  // الصندوق اللي قبله. نفس المعالجة في التلات شاشات.
  return (
    <View style={styles.wrap}>
      <View ref={containerRef} style={styles.widget} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    marginBottom: 4,
  },
  widget: {
    minHeight: 66,
    alignItems: "center",
  },
});
