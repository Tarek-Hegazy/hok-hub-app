import { initAccountTypeStyles } from "./src/services/accountTypeStyles";
import { AppState, Platform } from "react-native";

// Wikia/Fandom answer any image request that carries a Referer with a generic
// "no image" graphic instead of the real file, so remote artwork only loads
// when the browser sends no referrer. expo-image exposes no referrerPolicy, so
// the policy is set once for the whole web document before images load.
if (Platform.OS === "web" && typeof document !== "undefined") {
  const existing = document.querySelector('meta[name="referrer"]');
  const meta = existing ?? document.createElement("meta");
  meta.setAttribute("name", "referrer");
  meta.setAttribute("content", "no-referrer");
  if (!existing) document.head.appendChild(meta);
}

// كاش الصور على الويب: الـSW بيحفظ صور الأبطال والكاروسيل في Cache API عشان
// تظهر أوفلاين (الصور بتيجي من سيرفرات مابتبعتش CORS، فالـfetch العادي ممنوع).
if (Platform.OS === "web" && typeof navigator !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/offline-images-sw.js").catch(() => {
    // من غير SW الصور بتشتغل أونلاين عادي، بس مش هتتحفظ.
  });
}

// نسخة الويب تفتح بمقاس موبايل في نص الشاشة، والموبايل الأصلي مش متأثر.
if (Platform.OS === "web" && typeof document !== "undefined") {
  const frameStyleId = "hok-web-mobile-frame";
  if (!document.getElementById(frameStyleId)) {
    const frameStyle = document.createElement("style");
    frameStyle.id = frameStyleId;
    frameStyle.textContent = `
      html, body { margin: 0; background: #0F0F10; }
      #root {
        width: 100%;
        max-width: 430px;
        margin: 0 auto;
        height: 100vh;
        height: 100dvh;
        /* overflow: clip مش hidden: الاتنين بيقصّوا، لكن hidden **بيسمح**
           بالتمرير البرمجي (scrollTop) والتمرير ده هو اللي كان بيزحزح التطبيق
           كله لفوق ٣٤px ويقصّ عناوين الشاشات اللي فوقها هامش صغير زي المتجر.
           clip بيمنع التمرير خالص. hidden مسيبة كـfallback للمتصفحات القديمة. */
        overflow: hidden;
        overflow: clip;
        background: #000;
        box-shadow: 0 0 0 1px rgba(231, 194, 122, 0.18), 0 18px 60px rgba(0, 0, 0, 0.45);
      }
      /* سكرول بار دارك موحّد: المتصفح بيرسم السكرول بار الأبيض native، وده كان
         بيطلع في ٤ شاشات أدمن + تعديل الفريق. عرض ١٠px، تراك دارك، والمقبض ذهبي. */
      * { scrollbar-width: thin; scrollbar-color: rgba(231, 194, 122, 0.45) #141416; }
      ::-webkit-scrollbar { width: 10px; height: 10px; }
      ::-webkit-scrollbar-track { background: #141416; }
      ::-webkit-scrollbar-thumb {
        background: rgba(231, 194, 122, 0.45);
        border-radius: 999px;
        border: 2px solid #141416;
      }
      ::-webkit-scrollbar-thumb:hover { background: rgba(231, 194, 122, 0.7); }
      ::-webkit-scrollbar-corner { background: #141416; }
      /* react-native-web بيرسم المودال في portal على body برّه #root، فبنحصوره في نفس الفريم. */
      body > div:has([role="dialog"]) {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 50%;
        width: 100%;
        max-width: 430px;
        transform: translateX(-50%) translateZ(0);
        z-index: 10;
      }
    `;
    document.head.appendChild(frameStyle);
  }
}

import "react-native-gesture-handler";
import React, { Component, ErrorInfo, ReactNode, useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
// 🔹 1. استيراد دال>ة التنقل والـ Ref
import RootNavigator from "./src/navigation/RootNavigator";
import ConnectionPill from "./src/components/shared/ConnectionPill";
import { StatusBar } from "expo-status-bar";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { APP_FONT, APP_FONT_ALIASES, APP_FONT_ASSETS } from "./src/theme/typography";
import { fontsAreEmbedded } from "./src/theme/embeddedFonts";

// السبليش النيتف بيفضل ظاهر لحد أول فريم من شاشة التحميل بتاعتنا، وبعدها
// بيتشال — بدل الفجوة السودة اللي كانت بين سبليش أندرويد وأول رسم من التطبيق
// (اللوجو، وبعدها شاشة سودة فاضية، وبعدها اللودينج). شاشة التحميل هي اللي
// بتستمر بعد كده لحد ما الداتا تجهز، وبعدها الهوم.
if (Platform.OS !== "web") {
  void SplashScreen.preventAutoHideAsync().catch(() => undefined);
}
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import { Provider, useDispatch, useSelector } from "react-redux";
import { store, persistor, AppDispatch, RootState } from "./src/store/store";
import { ThemeProvider, useTheme } from "./src/context/ThemeContext";
import { lightColors } from "./src/theme/theme";
import { supabase } from "./src/lib/supabaseClient";
import { logAppError, markLaunchStage } from "./src/lib/errorLog";
import {
  hydrateCarouselCacheOnly,
  hydrateCarouselFromCache,
} from "./src/store/slices/carouselSlice";
import { bindAutoApply, runUpdateCycle } from "./src/lib/otaUpdate";
import UpdatePill from "./src/components/shared/UpdatePill";
import AsyncStorage from "@react-native-async-storage/async-storage";
import FirstRunPreload, { FIRST_RUN_DONE_KEY } from "./src/components/shared/FirstRunPreload";
import StartupSplash from "./src/components/shared/StartupSplash";
import { onInitialNavigationSettled, primeNotificationTap } from "./src/lib/pendingNotificationTap";

// إشعار فتح التطبيق بيتقرا هنا، قبل أي رسم: ده اللي بيمنع إن الهوم يظهر
// والتنقل يحصل بعده بثانيتين.
primeNotificationTap();
import { hydrateHomeSectionsCache } from "./src/screens/HomeScreen";
import { runStartupPrewarm } from "./src/lib/startupPrewarm";
import { flushSessionTelemetry, startSessionTelemetry } from "./src/lib/sessionTelemetry";
import { sweepImageCache } from "./src/lib/imageCache";
import { useNetworkStatus } from "./src/hooks/useNetworkStatus";
import HeroPrefetch from "./src/components/shared/HeroPrefetch";
import { setSession } from "./src/store/slices/authSlice";
import { fetchProfile, clearProfile } from "./src/store/slices/profileSlice";
import "react-native-url-polyfill/auto";

/**
 * أقل مدة تفضل فيها شاشة التحميل ظاهرة (مللي).
 *
 * ٢٠٠٠ مش تأخير: تحتها جملة «لا تنسى ذكر الله» اللي طارق عايز اليوزر يقراها.
 * الشاشة تفضل لحد ما تعدّي المدة دي أو الشغل يخلص — أيهما أطول، ومفيش
 * انتظار زيادة بعد ما الشغل يخلص.
 */
const SPLASH_MIN_HOLD_MS = 2000;

/**
 * أقصى انتظار لقرار الأوث (وجود الجلسة والبروفايل).
 *
 * كان ٣٠٠٠ وكان هو اللي بيخلي الفتحة الدافية ٣ ثواني لما البروفايل يتأخر:
 * الشاشة كانت بتستنى النداء كامل. دلوقتي بنستنى ١٢٠٠ بس، والبروفايل بيكمّل
 * تحميله في الخلفية (والرول بيتحدّث أول ما يوصل).
 */
const AUTH_DECISION_FALLBACK_MS = 1200;

/**
 * أقصى مدة يقدر الغطا يفضل شايلها بعد الجاهزية (مللي).
 *
 * محسوبة من لحظة `ready` مش من أول تركيب التطبيق: قبل كده كانت ٢٥٠٠ من أول
 * التركيب، فلو الجاهزية اتأخرت شوية كان الغطا بيتشال قبل ما الوجهة ترسم.
 */
const SPLASH_COVER_MAX_MS = 4000;

import { fetchActiveEvents } from "./src/store/slices/eventsSlice";
import { fetchHokFeed } from "./src/store/slices/hokFeedSlice";
import { resetContentManifest } from "./src/lib/contentVersions";
import ToastHost from "./src/components/shared/ToastHost";
import ImageConfirmProvider from "./src/components/shared/ImageConfirmProvider";
import AppAlertHost from "./src/components/shared/AppAlertHost";

// وصلنا لآخر استيراد في App: كل موديولات الشجرة اتحملت. لو العملية ماتت قبل كده
// (زي باندل ناقص فيه موديول native أو قيمة env مفقودة بترمي وقت التحميل)،
// المرحلة اللي بعدها مابتتسجلش وده اللي بيبان في app_errors.
markLaunchStage("app:modules");

// ✨✨✨ تم تعديل هذه الدالة بالكامل ✨✨✨
function PresenceManager() {
  // الزائر من غير جلسة مالوش هوية، فمفيش presence يتسجل له. الدالة نفسها
  // مقفولة على anon في الداتا، فالنداء من غير جلسة بيرجع permission denied.
  const hasSession = useSelector((state: RootState) => !!state.auth.session);
  useEffect(() => {
    if (!hasSession) return;
    let deviceId: string | null = null;
    let cancelled = false;
    const beat = async () => {
      try {
        if (!deviceId) {
          const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
          deviceId = await AsyncStorage.getItem("hokhub-device-id");
          if (!deviceId) {
            deviceId = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
            await AsyncStorage.setItem("hokhub-device-id", deviceId);
          }
        }
        if (!cancelled) {
          await supabase.rpc("touch_presence", { p_device_id: deviceId });
        }
      } catch {
        // Presence is best-effort; never block the app.
      }
    };
    void beat();
    const timer = setInterval(() => void beat(), 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [hasSession]);
  return null;
}

function AuthManager() {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    // هذا سيستمع فقط لتغيرات حالة الدخول والخروج
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      dispatch(setSession(session));

      // ✨ التعديل الجوهري هنا ✨
      if (session) {
        // عند تسجيل الدخول، اطلب دائمًا نسخة جديدة ومحدثة من البروفايل
        // نمرر lastSync: null لإجباره على جلب البيانات من السيرفر
        dispatch(fetchProfile({ user: session.user, lastSync: null }));
      } else {
        // عند تسجيل الخروج، قم بمسح البروفايل
        dispatch(clearProfile());
      }
    });

    // عند إغلاق التطبيق، نلغي الاشتراك
    return () => subscription.unsubscribe();
  }, [dispatch]); // الاعتماد على dispatch فقط

  return null;
}

// ✨✨✨ ٢. إضافة المكون الجديد بالكامل ✨✨✨

function RealtimeManager() {
  const dispatch = useDispatch<AppDispatch>();

  // ريال تايم للمحتوى اللي لازم يظهر فورًا: البوستات بس (hok_feed) — البوست
  // الجديد والردود بتوصل من غير ما المستخدم يعمل حاجة.
  //
  // باقي المحتوى (أبطال/أقسام/نصوص/كاروسيل) قنواته اتشالت: كل قناة كانت فتحة
  // websocket ورسالة في اللوج، والتعديل بيوصل مع أول فتحة أو رجوع من الخلفية
  // بطلب نسخة واحد. عدّادات المشاهدات كذلك بتتقرا عند فتح الشاشة بدل البث.
  useEffect(() => {
    const channel = supabase
      .channel("public:hok_feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "hok_feed" }, () => {
        void dispatch(fetchHokFeed(null));
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [dispatch]);

  return null;
}

function AppContent() {
  const { mode } = useTheme();
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();

  useEffect(() => {
    // ألوان أنواع الحسابات (الاسم والبادج) بتتحمل من الكاش فورًا وبعدين من
    // الجدول. من غير النداء ده الشاشات كانت بتفضل على ألوان الثيم.
    void initAccountTypeStyles();
    // تسخين كاش الأوفلاين مرة واحدة لكل تحديث: عشان أول فتحة أونلاين بعد أي
    // OTA تملّي الكاش من غير ما المستخدم يفتح الشاشات بنفسه.
    void runStartupPrewarm(dispatch, isConnected);
    // تليمترية الجلسة: بتبدأ العدّ من هنا وبتتكتب مرة واحدة عند الخروج.
    startSessionTelemetry();
    // رجوع التطبيق من الخلفية = أول ما نعرف لو فيه محتوى جديد: بنصفّر النسخة
    // اللي في الذاكرة، فأول شاشة تسأل بتعمل طلب نسخة واحد.
    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") resetContentManifest();
      // خروج للخلفية = نهاية الجلسة: بنكتب صف التليمترية الوحيد (مرة واحدة).
      if (state === "background" || state === "inactive") void flushSessionTelemetry();
    });
    return () => appStateSub.remove();
    dispatch(fetchActiveEvents()); // ✨ إضافة
    // isConnected جزء من المنطق (الـprewarm بيستنى الاتصال)، فبيتسجّل هنا.
  }, [dispatch, isConnected]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* بيل واحد لحالة الاتصال: لا يوجد اتصال → جاري إعادة الاتصال →
          تم الاتصال. مابياخدش مساحة ومابيظهرش أكتر من واحد في نفس الوقت. */}
      <ConnectionPill />
      <RootNavigator />
      <AuthManager />
      <PresenceManager />
      <RealtimeManager />
      <StatusBar style={mode === "light" ? "dark" : "light"} />
      <ToastHost />
      <AppAlertHost />
      {/* تحميل أول مرة: فوق كل حاجة عشان المستخدم يشوف تقدّم واضح بدل شاشات
          فاضية. بدون نت مش بيظهر أصلًا. */}
      <FirstRunPreload />
    </GestureHandlerRootView>
  );
}

// التطبيق مرسوم RTL يدويًا (row-reverse + writingDirection) في كل مكان، وده
// اللي بيظهر صح على الويب. لما النظام بيفرض RTL على أندرويد (supportsRtl في
// المانيفست + لغة الجهاز عربي) بيحصل قلب مزدوج، فبنقفل الاتجاه على LTR.
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

export default function App() {
  return (
    <AppErrorBoundary>
      <Provider store={store}>
        <ThemeProvider>
          <AppShell />
        </ThemeProvider>
      </Provider>
    </AppErrorBoundary>
  );
}

/**
 * بوابة التشغيل: شاشة افتتاح واحدة (بألوان الثيم) لحد ما كل حاجة تبقى جاهزة —
 * الخطوط، استرجاع التخزين، ووضع الثيم. كل شرط له سقف انتظار، فمفيش حالة
 * يقدر التطبيق يعلّق فيها على شاشة فاضية للأبد (ده كان بيحصله ويحتاج ريستارت).
 */
function AppShell() {
  const { themeReady, theme } = useTheme();
  const dispatch = useDispatch<AppDispatch>();

  // أول رسم فعلي للشل: لو الفتحة وقفت قبل كده يبان إن المشكلة قبل الرسم
  // (تحميل موديولات/نيتيف)، ولو بعده يبان إنها في الرسم أو اللي بعده.
  useEffect(() => {
    markLaunchStage("splash:firstRender");
  }, []);
  useEffect(() => {
    if (themeReady) markLaunchStage("splash:theme");
  }, [themeReady]);

  // ⬇️ تجهيز الكاش قبل ما أي شاشة تتركّب. الكاروسيل وأقسام الرئيسية بيتقروا
  // من التخزين هنا (كاش فقط، من غير شبكة) وبعدين الشاشات بتلاقيهم جاهزين في
  // أول رسم. قبل كده كانت الرئيسية بتتركّب وهي فاضية، فتطلع «جاري تحميل
  // الأقسام...» والسكلتون لحظة الفتح رغم إن الكاش مليان.
  const [cacheHydrated, setCacheHydrated] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => {
      if (alive) setCacheHydrated(true);
      markLaunchStage("splash:hydrate:done");
    };
    markLaunchStage("splash:hydrate");
    void (async () => {
      try {
        await Promise.all([dispatch(hydrateCarouselCacheOnly()), hydrateHomeSectionsCache()]);
      } catch {
        // كاش اتخرب أو قراءة فشلت: منكمل عادي والشبكة بتملا الشاشة.
      }
      done();
    })();
    // سقف: قراءة كاش معلّقة ماينفعش تعطّل فتح التطبيق.
    const timer = setTimeout(done, 1500);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [dispatch]);

  // بعد ما المحتوى يظهر: تحديث الكاروسيل من الشبكة لو الكاش كان فاضي (جهاز
  // جديد). بيتنفّذ بعد البوابة عشان مايعطّلهاش.
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    if (!booted) return;
    void dispatch(hydrateCarouselFromCache());
  }, [booted, dispatch]);

  // لو الباينري فيه الخطوط مدمجة (versionCode 8+)، مفيش أي تحميل خالص:
  // useFonts بترجع جاهز على طول والخط موجود نيتيف من أول فريم.
  const fontsEmbedded = fontsAreEmbedded();
  const [fontsLoaded, fontError] = useFonts(
    fontsEmbedded
      ? {}
      : {
          [APP_FONT.regular]: APP_FONT_ASSETS.regular,
          [APP_FONT.medium]: APP_FONT_ASSETS.medium,
          [APP_FONT.semibold]: APP_FONT_ASSETS.semibold,
          [APP_FONT.bold]: APP_FONT_ASSETS.bold,
          ...APP_FONT_ALIASES,
        },
  );
  const [fontTimeout, setFontTimeout] = useState(false);
  const [rehydrated, setRehydrated] = useState(() => persistor.getState().bootstrapped);

  useEffect(() => {
    const timer = setTimeout(() => setFontTimeout(true), 6000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (persistor.getState().bootstrapped) {
      setRehydrated(true);
      return;
    }
    const unsubscribe = persistor.subscribe(() => {
      if (persistor.getState().bootstrapped) setRehydrated(true);
    });
    // التخزين لو ماستجابش (قراءة علّقت أو الملف اتخرب) بنكمل من غير الكاش
    // بدل ما نفضل على شاشة فاضية — الشاشات بتجيب داتا من الشبكة أصلًا.
    const timer = setTimeout(() => setRehydrated(true), 4000);
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  // ⬇️ قرار الافتتاح: جلسة مقروءة + (زائر، أو بروفايل موجود). الشاشة الافتتاحية
  // تفضل هي هي لحد ما القرار يتّخذ، فالانتقال للهوم بيحصل مرة واحدة من غير
  // شاشة افتتاح تانية في النص (كان ده سبب «الافتتاح بيظهر مرتين»).
  const isInitialized = useSelector((state: RootState) => state.auth.isInitialized);
  const session = useSelector((state: RootState) => state.auth.session);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const [authDecision, setAuthDecision] = useState(false);
  useEffect(() => {
    if (authDecision) return;
    if (isInitialized && (!session || profile)) {
      setAuthDecision(true);
      return;
    }
    const timer = setTimeout(() => setAuthDecision(true), AUTH_DECISION_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [authDecision, isInitialized, session, profile]);

  // نفس مدة الثانيتين اللي كانت في الراوتر، بس من مكان واحد: شاشة الافتتاح
  // بقت بتترسم مرة واحدة، ومدتها بتتكفّل هنا بدل ما تتكرر في شجرة تانية.
  const [minHoldDone, setMinHoldDone] = useState(false);
  useEffect(() => {
    // الانتظار الثابت ثانيتين كان بيتحسب في **كل** فتحة، فالفتحة الدافية كانت
    // بتبدأ بشاشة تحميل ثانيتين حتى والكاش جاهز — وده اللي كان بيخلي الكاروسيل
    // ياخد ٣-٤ ثواني كل مرة (شكوى طارق ٢٧ ديسمبر).
    //
    // أول تثبيت (مفيش كاش ولا تحميل أول): الانتظار زي ما هو عشان الشاشة تبان
    // وتتحمّل البيانات. أي فتحة بعد كده: ٢٥٠ مللي بس — كفاية إن شاشة التحميل
    // تترسم من غير وميض، ومش بتأخّر المحتوى الجاهز.
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    void AsyncStorage.getItem(FIRST_RUN_DONE_KEY)
      .catch(() => null)
      .then((done) => {
        if (cancelled) return;
        timer = setTimeout(() => setMinHoldDone(true), SPLASH_MIN_HOLD_MS);
      });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const fontsReady = fontsEmbedded || fontsLoaded || Boolean(fontError) || fontTimeout;

  const ready =
    fontsReady && rehydrated && themeReady && cacheHydrated && authDecision && minHoldDone;

  // السبليش النيتف بيتشال أول ما شاشة التحميل بتاعتنا تبقى مرسومة على الشاشة
  // — مش لما المحتوى يبقى جاهز. قبل كده كان بيتشال عند الجاهزية، يعني كان
  // بيغطي شاشة التحميل كلها وكان بيحصل قفزة من اللوجو للهوم على طول.
  // دلوقتي: سبليش نيتف → شاشة التحميل بتاعتنا → الهوم.
  // السبليش النيتف بيفضل على الشاشة لحد ما الخطوط تبقى جاهزة: هو شاشة
  // لوجو بس من غير نص، فمفيش أي كلام بيترسم بخط النظام في الـcold start.
  // بعدها بنسلّم لشاشة التحميل بتاعتنا وهي بتترسم بالخط الصح من أول فريم.
  useEffect(() => {
    if (Platform.OS === "web") return;
    if (!fontsReady) return;
    markLaunchStage("splash:hide");
    void SplashScreen.hideAsync()
      .then(() => markLaunchStage("splash:hide:done"))
      .catch(() => undefined);
  }, [fontsReady]);

  // علامة المرحلة: لو العملية ماتت قبل "content" التشغيل اللي بعده بيسجلها
  // كموت غامض (كراش نيتف أو قتل من النظام) في لوحة الأدمن. المراحل الفرعية دي
  // بتقول بالظبط فين مات: تحميل الخط ولا قراءة التخزين ولا قرار الجلسة.
  useEffect(() => {
    if (fontsReady) markLaunchStage("splash:fonts");
  }, [fontsReady]);
  useEffect(() => {
    if (rehydrated) markLaunchStage("splash:storage");
  }, [rehydrated]);
  useEffect(() => {
    if (authDecision) markLaunchStage("splash:auth");
  }, [authDecision]);
  useEffect(() => {
    markLaunchStage(ready ? "content" : "splash");
    if (ready) setBooted(true);
  }, [ready]);

  // دورة التحديث الهوائي: بتتحرك بعد ما المحتوى يظهر (مش في الـboot عشان
  // ماتأخرش أول رسم)، وبتعيد المحاولة لو تنزيل اتقطع، وبتطبّق التحديث لما
  // التطبيق يرجع للواجهة بدل ما نقول للمستخدم اقفل وافتح.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      void runUpdateCycle();
    }, 2500);
    // تنظيف ملفات الصور اليتيمة: مرة واحدة لكل إصدار، بعد ما المحتوى يظهر
    // (مش في الـboot). بيشيل النسخ القديمة من غير امتداد والملفات اللي
    // فاضية من الفهرس، ومابيمسحش أي صورة مستخدمها شايفها.
    const sweepTimer = setTimeout(() => {
      void sweepImageCache().catch(() => undefined);
    }, 6000);
    const unbind = bindAutoApply();
    return () => {
      clearTimeout(timer);
      clearTimeout(sweepTimer);
      unbind();
    };
  }, [ready]);

  // ⬇️ شاشة افتتاح واحدة متواصلة.
  //
  // قبل كده كان فيه `return <StartupSplash/>` مبكر للجاهزية، وبعده نفس
  // المكوّن بيتركّب تاني جوه overlay — مكانين مختلفين في الشجرة، يعني React
  // بيعمل unmount لواحد وmount للتاني في نفس اللحظة: اللوجو بيتعاد تركيبه
  // والنص بيعمل فيد من الأول، وعلى الجهاز بيبان كأن اللودر اختفى ورجع.
  // دلوقتي الشجرة ثابتة: StartupSplash في نفس المكان من أول فتحة لحد الهوم،
  // والغطا بيتشال لما الوجهة النهائية ترسم — مش لما التنقل يبقى «جاهز» بس.
  const [navSettled, setNavSettled] = useState(false);
  useEffect(() => onInitialNavigationSettled(() => setNavSettled(true)), []);
  // الوجهة مش نهائية طول ما فيه جلسة وصفّها لسه ماوصلش: الراوتر في الحالة دي
  // بيعرض شاشة الافتتاح بتاعته (راوت Splash)، فلو شيلنا الغطا بدري بتظهر
  // شاشة تحميل تانية بعد الأولى.
  const destinationReady = !session?.user || Boolean(profile);
  // سقف أمان محسوب من الجاهزية: لو التنقل أو البروفايل اتأخر، الغطا مايفضلش
  // قافل التطبيق للأبد.
  const [coverExpired, setCoverExpired] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setCoverExpired(true), SPLASH_COVER_MAX_MS);
    return () => clearTimeout(timer);
  }, [ready]);
  const splashCovering = !coverExpired && (!navSettled || !destinationReady);

  return (
    // initialMetrics: من غيرها الـSafeAreaProvider بيرسم فريم فاضي لحد ما
    // يقيس الحواف، والفريم ده بيبان فراغ بين اللودر والمحتوى.
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {ready ? (
        <>
          {/* تحميل تفاصيل الأبطال في الخلفية (مالوش واجهة). */}
          <HeroPrefetch />
          <ImageConfirmProvider>
            <AppContent />
          </ImageConfirmProvider>
          <UpdatePill />
        </>
      ) : null}
      {!ready || splashCovering ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }]}>
          <StartupSplash />
        </View>
      ) : null}
    </SafeAreaProvider>
  );
}

interface AppErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("HOK Hub failed to render:", error, info.componentStack);
    // نفس الخطأ بيروح لسجل الأخطاء في سوبابيز عشان يظهر في لوحة الأدمن.
    void logAppError({
      errorType: "react",
      message: error?.message ?? String(error),
      stack: error?.stack ?? null,
      componentStack: info?.componentStack ?? null,
    });
  }

  render() {
    if (this.state.error) {
      return (
        <View style={startupStyles.error}>
          <Text style={startupStyles.errorTitle}>لم يتمكن HOK Hub من التحميل</Text>
          <Text selectable style={startupStyles.errorMessage}>
            {String(
              this.state.error?.message ?? "حدث خطأ أثناء تحميل التطبيق. يرجى المحاولة مرة أخرى.",
            )}
          </Text>
          <Pressable
            style={startupStyles.retryButton}
            onPress={() => this.setState({ error: null })}
          >
            <Text style={startupStyles.retryText}>حاول مرة أخرى</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const startupStyles = StyleSheet.create({
  error: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: lightColors.background,
  },
  errorTitle: {
    color: lightColors.textPrimary,
    fontFamily: APP_FONT.bold,
    fontSize: 20,
    textAlign: "center",
  },
  errorMessage: {
    color: lightColors.textSecondary,
    fontFamily: APP_FONT.regular,
    fontSize: 15,
    marginTop: 8,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: lightColors.primary,
  },
  retryText: {
    color: lightColors.surface,
    fontFamily: APP_FONT.bold,
    fontSize: 15,
  },
});
