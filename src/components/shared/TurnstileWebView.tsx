// src/components/shared/TurnstileWebView.tsx
//
// Cloudflare Turnstile جوه WebView — للأندرويد/iOS.
//
// ليه: Turnstile ملهاش SDK أصلي لـReact Native، والموقع بيحمي تسجيل الدخول
// بكابتشا على مستوى المشروع، فمن غير توكن أي محاولة دخول من التطبيق الأصلي
// بترجع خطأ كابتشا. الحل: نشغّل تحدي Turnstile جوه WebView وناخد التوكن منه.
//
// نقطة حرجة: Turnstile بيرفض يعمل challenge لو الـhostname مش مسجّل في قايمة
// الدومينات بتاعة الـsite key. عشان كده الـWebView بيحمّل صفحة محلية لكن
// بـbaseUrl على دومين التطبيق المنشور — فكلاود فلير شايف الدومين الصح.
//
// لو أي حاجة فشلت (سكربت مش محمّل، دومين مش مسجّل، نت قطع) بنرجّع null وبنقول
// للشاشة تعرض رسالة «تحقق فشل، جرّب تاني» بدل ما تسيب المستخدم واقف.

import React, { useCallback, useMemo, useState } from "react";
import { View, StyleSheet, ActivityIndicator, Text } from "react-native";
import { WebView } from "react-native-webview";
import { TURNSTILE_SITE_KEY } from "../../config/captcha";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";

/** الدومين اللي الـsite key متسجّل عليه في كلاود فلير. */
const ORIGIN = "https://hok-hub-app.vercel.app";

interface Props {
  onToken: (token: string | null) => void;
  themeMode?: "light" | "dark";
  resetKey?: number;
}

export default function TurnstileWebView({ onToken, themeMode = "dark", resetKey = 0 }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [failed, setFailed] = useState(false);

  const html = useMemo(
    () => `<!doctype html><html lang="ar" dir="rtl"><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<style>
  html,body{margin:0;padding:0;background:transparent;overflow:hidden;
    font-family:system-ui,-apple-system,sans-serif;}
  #wrap{display:flex;justify-content:center;align-items:center;min-height:78px}
</style>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
</head><body>
<div id="wrap"></div>
<script>
  var sent = false;
  function post(payload) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(payload));
  }
  function render() {
    if (!window.turnstile) { setTimeout(render, 150); return; }
    window.turnstile.render(document.getElementById("wrap"), {
      sitekey: ${JSON.stringify(TURNSTILE_SITE_KEY)},
      theme: ${JSON.stringify(themeMode)},
      language: "ar",
      size: "normal",
      appearance: "always",
      callback: function (token) { sent = true; post({ type: "token", token: token }); },
      "expired-callback": function () { post({ type: "token", token: null }); },
      "error-callback": function () { post({ type: "error" }); }
    });
  }
  render();
  // شبكة أمان: لو مفيش توكن بعد 25 ثانية، بلّغ الشاشة بدل ما تفضل مستنية.
  setTimeout(function () { if (!sent) post({ type: "timeout" }); }, 25000);
</script>
</body></html>`,
    [themeMode],
  );

  const handleMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      try {
        const data = JSON.parse(event.nativeEvent.data) as { type: string; token?: string | null };
        if (data.type === "token") onToken(data.token ?? null);
        if (data.type === "error" || data.type === "timeout") {
          setFailed(true);
          onToken(null);
        }
      } catch {
        onToken(null);
      }
    },
    [onToken],
  );

  if (!TURNSTILE_SITE_KEY) return null;

  return (
    <View style={styles.wrap}>
      <WebView
        key={resetKey}
        originWhitelist={["*"]}
        source={{ html, baseUrl: ORIGIN }}
        onMessage={handleMessage}
        onError={() => {
          setFailed(true);
          onToken(null);
        }}
        javaScriptEnabled
        domStorageEnabled
        // الشكل: ارتفاع الويدجت العادي 65 + هامش، ومفيش سكرول ولا خلفية.
        style={styles.web}
        containerStyle={styles.web}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
        androidLayerType="hardware"
        setBuiltInZoomControls={false}
        // كلاود فلير محتاج referrer من الدومين المسجّل.
        applicationNameForUserAgent="HOKHub/1.0"
      />
      {failed ? (
        <View style={styles.failRow}>
          <ActivityIndicator size="small" color={theme.textSecondary} />
          <Text style={styles.failText}>التحقق بيحمّل، استنى لحظة…</Text>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: 16,
      marginBottom: 4,
      minHeight: 86,
    },
    web: { width: 320, height: 86, backgroundColor: "transparent" },
    failRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: 4 },
    failText: { ...TYPOGRAPHY.caption, color: theme.textSecondary, writingDirection: "rtl" },
  });
