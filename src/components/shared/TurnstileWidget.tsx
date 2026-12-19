// src/components/shared/TurnstileWidget.tsx
//
// Cloudflare Turnstile على الويب. المفتاح بييجي من البيئة، ولو مش موجود
// الكومبوننت مابيعرضش أي حاجة والـ token بيفضل null — يعني التطبيق شغال عادي
// لحد ما المفتاح يتحط، ومفيش أي كسر في تسجيل الدخول أو إنشاء الحساب.
//
// المفتاح في src/config/captcha.ts (مفتاح عام)، وبيتغيّر من
// EXPO_PUBLIC_TURNSTILE_SITE_KEY وقت البناء لو حبيت.

import React, { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { TURNSTILE_SITE_KEY } from "../../config/captcha";
import TurnstileWebView from "./TurnstileWebView";

const SITE_KEY = TURNSTILE_SITE_KEY;

export const isCaptchaEnabled = Platform.OS === "web" && SITE_KEY.length > 0;

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const loadScript = () =>
  new Promise<void>((resolve) => {
    if (typeof document === "undefined") {
      resolve();
      return;
    }
    if (window.turnstile) {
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
  const containerRef = useRef<View | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  // الحاوية بتاخد مقاسها من الويدجت نفسه بعد الرندر (مش رقم ثابت) عشان
  // مايحصلش قص لو كلاود فلير رجّعت مقاس مختلف.
  const [boxW, setBoxW] = useState<number | null>(null);

  useEffect(() => {
    if (!isCaptchaEnabled) {
      onToken(null);
      return;
    }
    let alive = true;
    void loadScript().then(() => {
      if (!alive || !containerRef.current) return;
      const turnstile = window.turnstile;
      if (!turnstile) return;
      // مانرندرش قبل ما الحاوية يبقى لها عرض حقيقي: كلاود فلير بيقيس عرض
      // الحاوية وقت الرندر، ولو كانت صفر بيرسم نسخة compact مصغّرة ومقطوعة.
      const waitForWidth = (tries = 0) => {
        const host = containerRef.current as HTMLElement | null;
        const w = host?.offsetWidth ?? 0;
        if (w >= 250 || tries >= 20) {
          if (!alive) return;
          renderNow();
        } else {
          window.setTimeout(() => waitForWidth(tries + 1), 100);
        }
      };
      const renderNow = () => {
        if (widgetIdRef.current) {
          try {
            turnstile.remove(widgetIdRef.current);
          } catch {
            // الويدجت اتشال خلاص
          }
        }
        widgetIdRef.current = turnstile.render(containerRef.current as unknown as HTMLElement, {
          // الحاوية بتتوسّع للويدجت كامل، والمقاس النهائي بيتقاس بعده.

          sitekey: SITE_KEY,
          // الويدجت العادي ٣٠٠×٦٥؛ بنحدده صريح عشان مايجيش compact مصغّر.
          size: "normal",
          appearance: "always",
          theme: themeMode,
          language: "ar",
          callback: (token: string) => onToken(token),
          "expired-callback": () => onToken(null),
          "error-callback": () => onToken(null),
        });
        // قياس الويدجت الفعلي بعد ما يترندر (الـiframe جوه الحاوية).
        const measure = (tries = 0) => {
          const host = containerRef.current as HTMLElement | null;
          const frame = host?.querySelector?.("iframe") as HTMLElement | null;
          const w = Math.round(frame?.offsetWidth || host?.offsetWidth || 0);
          if (w > 0) setBoxW(w);
          else if (tries < 12) window.setTimeout(() => measure(tries + 1), 250);
        };
        window.requestAnimationFrame(() => measure());
      };
      waitForWidth();
    });
    return () => {
      alive = false;
      const turnstile = window.turnstile;
      if (turnstile && widgetIdRef.current) {
        try {
          turnstile.remove(widgetIdRef.current);
        } catch {
          // خلاص
        }
        widgetIdRef.current = null;
      }
    };
    // onToken prop من الأب؛ إضافته تعيد بناء الويدجت كل رندر.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, themeMode]);

  // على الأندرويد/iOS: Turnstile ملهاش SDK أصلي، فبنشغّل التحدي جوه WebView
  // وناخد التوكن منه. من غير كده أي دخول من التطبيق الأصلي بيرجع خطأ كابتشا.
  if (Platform.OS !== "web") {
    return <TurnstileWebView onToken={onToken} themeMode={themeMode} resetKey={resetKey} />;
  }

  if (!isCaptchaEnabled) return null;
  // الويدجت بيتمركز أفقيًا جوه عمود الفورم، ومسافة فوقه عشان مايلزقش في
  // الصندوق اللي قبله. نفس المعالجة في التلات شاشات.
  return (
    <View style={styles.wrap}>
      <View ref={containerRef} style={[styles.widget, boxW ? { width: boxW } : null]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    marginBottom: 4,
    // مفيش ارتفاع ثابت ولا scale على الحاوية: أي قص جاي من الويدجت نفسه.
    overflow: "visible",
  },
  widget: {
    // العرض والارتفاع الأدنى: الويدجت بياخد عرض الحاوية (ولو كانت صفر
    // بيترسم مصغّر)، والارتفاع سايبه auto عشان مايتقصّش، مع حد أدنى ٧٢
    // يكفي الويدجت العادي وحتى لو ظهرت رسالة خطأ تحته.
    width: "100%",
    maxWidth: 320,
    minHeight: 72,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
});
