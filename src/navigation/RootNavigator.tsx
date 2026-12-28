// src/navigation/RootNavigator.tsx

import React, { useCallback, useEffect, useMemo, useState } from "react";
import UpdateAvailableModal from "../components/shared/UpdateAvailableModal";
import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavDefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useDispatch, useSelector, useStore } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { clearProfile, fetchProfile, loadCachedProfile } from "../store/slices/profileSlice";
import { setSession } from "../store/slices/authSlice";
import { useSystemBack } from "../hooks/useSystemBack";
import { useAppResume } from "../hooks/useAppResume";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import ProfileSetupScreen from "../screens/auth/ProfileSetupScreen";
import { RootStackParamList } from "./types";

// ... (استيراد كل شاشاتك)
import StackNavigator from "./StackNavigator";
import OnboardingNavigator from "./OnboardingNavigator";
import AuthScreen from "../screens/auth/AuthScreen";
import LoginScreen from "../screens/auth/LoginScreen";
import SignUpScreen from "../screens/auth/SignUpScreen";
import ForgotPasswordScreen from "../screens/auth/ForgotPasswordScreen";
import ResetPasswordScreen from "../screens/auth/ResetPasswordScreen";
import RecoveryCodeScreen from "../screens/auth/RecoveryCodeScreen";
import { supabase } from "../lib/supabaseClient";
import Toast from "react-native-toast-message";
import { setCurrentScreen } from "../lib/errorLog";
import {
  consumePrimedTap,
  markInitialNavigationSettled,
  resolveNotificationDestination,
} from "../lib/pendingNotificationTap";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { clearLastRoute, consumeWarmReload, readLastRoute, saveLastRoute } from "../lib/lastRoute";
import { FIRST_RUN_DONE_KEY } from "../components/shared/FirstRunPreload";
import SplashScreen from "../screens/SplashScreen";
import { View, Text, TouchableOpacity, StyleSheet, InteractionManager } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { useThemedScreenLayout } from "../components/shared/ThemedScreenLayout";
import { ThemeColors } from "../theme/theme";
import { RADIUS } from "../theme/layout";
import { signOut } from "../services/authService";
import useSessionPolicy from "../hooks/useSessionPolicy";

function BannedScreen() {
  const { theme } = useTheme();
  const bannedStyles = useMemo(() => createBannedStyles(theme), [theme]);
  return (
    <View style={bannedStyles.container}>
      <Text style={bannedStyles.title}>تم حظر حسابك</Text>
      <Text style={bannedStyles.text}>
        حسابك محظور من استخدام التطبيق. وإن كنت ترى أن هذا خطأ فتواصل مع الإدارة.
      </Text>
      <TouchableOpacity style={bannedStyles.button} onPress={() => void signOut()}>
        <Text style={bannedStyles.buttonText}>تسجيل الخروج</Text>
      </TouchableOpacity>
    </View>
  );
}

const createBannedStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      gap: 12,
      backgroundColor: theme.background,
    },
    title: { fontSize: 24, fontFamily: APP_FONT.bold, color: theme.error },
    text: {
      fontFamily: APP_FONT.regular,
      fontSize: 16,
      color: theme.textSecondary,
      textAlign: "center",
    },
    button: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.md,
      paddingHorizontal: 24,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonText: { fontFamily: APP_FONT.semibold, fontSize: 16, color: theme.onPrimaryFill },
  });
import { consumeHeroesVotingRedirect } from "../services/postAuthRedirect";
import { subscribeToAuthDeepLinks } from "../services/authDeepLink";
import { NotificationTap, initializePushNotifications } from "../services/pushNotifications";
import { fetchHeroDetail, fetchHeroes } from "../store/slices/heroesSlice";
import { showAppAlert } from "../lib/appAlert";
import { scheduleDailyReminder } from "../services/dailyReminder";
import { localizedText } from "../components/heroes/heroData";
import { setResuming } from "../lib/connectionPillState";
import { APP_FONT } from "../theme/typography";

const Stack = createNativeStackNavigator<RootStackParamList>();

const RECOVERY_FLAG = "hokhub-password-recovery";
const readRecoveryFlag = () => {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(RECOVERY_FLAG) === "1";
  } catch {
    return false;
  }
};
const writeRecoveryFlag = (value: boolean) => {
  try {
    if (typeof localStorage === "undefined") return;
    if (value) localStorage.setItem(RECOVERY_FLAG, "1");
    else localStorage.removeItem(RECOVERY_FLAG);
  } catch {
    // التخزين مش متاح: الحالة تفضل في الذاكرة بس
  }
};

export default function RootNavigator() {
  const session = useSelector((state: RootState) => state.auth.session);
  const isInitialized = useSelector((state: RootState) => state.auth.isInitialized);
  const { theme, mode } = useTheme();
  const screenLayout = useThemedScreenLayout();
  const navigationTheme = useMemo(() => {
    const base = mode === "dark" ? NavDarkTheme : NavDefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: theme.background,
        card: theme.navbar,
        text: theme.textPrimary,
        primary: theme.primary,
        border: theme.goldHairline,
      },
    };
  }, [mode, theme]);
  // بيانات محفوظة بنستخدمها في التذكير اليومي: الإشعار المحلي بيمشي باسم
  // بطل/معدة حقيقي، ولو مفيش داتا بنختار رسالة مش محتاجة اختيار.
  const heroesForReminder = useSelector((state: RootState) => state.heroes.data);
  const itemsForReminder = useSelector((state: RootState) => state.equipment.data);
  const arcanaForReminder = useSelector((state: RootState) => state.emblems.data);
  const spellsForReminder = useSelector((state: RootState) => state.spells.data);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const profileStatus = useSelector((state: RootState) => state.profile.status);
  const profileError = useSelector((state: RootState) => state.profile.error);
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [navigationReady, setNavigationReady] = useState(false);
  // الافتتاح بقى ملك بوابة AppShell وحدها: بتفضل شاشة واحدة من أول التشغيل
  // لحد الهوم. المدة (ثانيتين) والانتظار اتنقلوا هناك، فمفيش شاشة افتتاح
  // تانية بتتركّب هنا وتعمل «وميض» في النص. الشرط اللي فاضل هنا بس هو حالة
  // حقيقية: مسجل دخول وصفّه لسه ماوصلش.
  const splashHold = false;
  const profileComplete = Boolean(
    profile &&
    profile.age != null &&
    profile.tags &&
    Array.isArray(profile.tags.roles) &&
    profile.tags.roles.length > 0,
  );
  const dispatch = useDispatch<AppDispatch>();
  // ٩٠ يوم خمول = خروج تلقائي (مفيش PIN/بصمة).
  useSessionPolicy(Boolean(session?.user));
  const profileRetries = React.useRef(0);
  // سقف لفحص الجلسة: قراءة الجلسة من التخزين ممكن تعلق (تزامن مع تخزين
  // redux-persist)، وكان التطبيق يفضل على شاشة الافتتاح للأبد. بعد ٨ ثواني
  // بنكمّل كزائر — والشاشات بتعيد الفحص من الشبكة أصلًا.
  useEffect(() => {
    if (isInitialized) return;
    const timer = setTimeout(() => {
      // قبل ما نحكم إن مفيش جلسة، نتأكد من سوبابيز نفسه. الإيفكت ده كان بيمسح
      // الجلسة بعد ٨ ثواني لو التخزين اتأخر، فيتحوّل المستخدم لزائر ويرجع
      // للهوم. دلوقتي بنمسح بس لو مفيش جلسة فعلًا.
      void supabase.auth
        .getSession()
        .then(({ data }: { data: { session: unknown } }) => {
          if (!data?.session) dispatch(setSession(null));
        })
        .catch(() => dispatch(setSession(null)));
    }, 8000);
    return () => clearTimeout(timer);
  }, [isInitialized, dispatch]);
  // (لينك استعادة كلمة المرور بيرجع بجلسة استعادة، فبنعرض شاشة كلمة مرور جديدة)
  const [recoveryMode, setRecoveryMode] = useState(readRecoveryFlag);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") {
        writeRecoveryFlag(true);
        setRecoveryMode(true);
      }
      // الجلسة في الريدكس هي اللي بتحدد الستاك (مسجل/زائر)، فلازم تتزامن مع
      // سوبابيز في كل تغيير. من غير كده الخروج بيمسح التوكن من التخزين بس
      // الستاك بيفضل زي ما هو والمستخدم يعلق على شاشة الإعدادات.
      if (event === "SIGNED_OUT") {
        // خروج «كاذب»: تجديد التوكن بيفشل أحيانًا (شبكة بتقطع لحظة) وسوبابيز
        // بيبعت SIGNED_OUT. قبل كده كنا بنصدّقه فورًا فنصفّر الستاك ونرجّع
        // المستخدم للهوم كزائر. بنتأكد الأول: لو فيه جلسة فعلًا بنتجاهل الحدث.
        // بنأجّل الفحص بره الـcallback: سوبابيز بيمسك قفل جوه onAuthStateChange،
        // وأي نداء للعميل جواه ممكن يعلّق.
        setTimeout(() => {
          void (async () => {
            const existing = await supabase.auth
              .getSession()
              .then(({ data }: { data: { session: unknown } }) => data?.session ?? null)
              .catch(() => null);
            if (existing) return;
            dispatch(setSession(null));
            dispatch(clearProfile());
            // الـNavigationContainer بيمسك الـroute الحالية، فتغيير الـkey لوحده
            // مابيرجّعش للجذر. بنصفّر الجذر على ستاك الزائر بعد ما الستاك الجديد
            // يترسم، عشان شاشة الإعدادات تتقفل فورًا والرئيسية تظهر.
            let tries = 0;
            const dropToGuest = () => {
              tries += 1;
              const names = navigationRef.isReady()
                ? navigationRef.getRootState()?.routeNames
                : null;
              if (names?.includes("GuestApp")) {
                navigationRef.resetRoot({ index: 0, routes: [{ name: "GuestApp" }] });
              } else if (tries < 6) {
                setTimeout(dropToGuest, 80);
              }
            };
            setTimeout(dropToGuest, 40);
          })();
        }, 0);
      } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        dispatch(setSession(nextSession ?? null));
      }
    });
    return () => subscription.unsubscribe();
  }, [dispatch, navigationRef]);

  // لينك hokhub://auth/callback: بنحوّل التوكنز لجلسة وبعدها نفتح شاشة كلمة مرور جديدة
  useEffect(
    () =>
      subscribeToAuthDeepLinks(() => {
        writeRecoveryFlag(true);
        setRecoveryMode(true);
      }),
    [],
  );

  // Signed in but profile not loaded yet (first login / transient failure):
  // keep retrying instead of falling back to the guest stack, which showed
  // "زائر" with a sign-out button and skipped onboarding.
  // أوفلاين: نعرض النسخة المتخزنة من البروفايل فورًا بدل شاشة الخطأ،
  // والشبكة لما ترجع بتحدّثها لوحدها.
  useEffect(() => {
    if (!session?.user?.id || profile) return;
    void dispatch(loadCachedProfile(session.user.id));
  }, [session?.user?.id, profile, dispatch]);

  useEffect(() => {
    if (!session?.user || profile) {
      profileRetries.current = 0;
      return;
    }
    if (profileStatus === "loading") return;
    if (profileRetries.current >= 5) return;
    profileRetries.current += 1;
    const timer = setTimeout(() => {
      dispatch(fetchProfile({ user: session.user, lastSync: null }));
    }, 1200);
    return () => clearTimeout(timer);
  }, [session, profile, profileStatus, dispatch]);

  // ضغطة على الإشعار: بنفتح الوجهة اللي الإشعار حددها — تاب كانت أو شاشة في
  // الـStack. قبل كده كان بيقبل «Community» بس، وأي وجهة تانية (زي المعدات)
  // كانت بتضيع في صمت.
  const store = useStore<RootState>();

  // البطل موجود عند المستخدم محليًا؟ (قايمة أو تفاصيل متخزنة)
  const heroIsLocal = useCallback(
    (heroId: string) => {
      const state = store.getState();
      const list = state.heroes?.data ?? [];
      if (list.some((hero) => String(hero.id) === heroId)) return true;
      return Boolean(state.heroes?.details?.[heroId]);
    },
    [store],
  );

  const handleNotificationTap = useCallback(
    async (tap: NotificationTap) => {
      if (!tap.target) return;
      // الصلاحية قبل التنقل: إشعار شات فريق والمستخدم مش عضو (أو الفريق
      // اتحل) كان بيفتح شاشة ميتة. بنروح لأقرب شاشة ليها صلاحية ومعاها سطر.
      const destination = await resolveNotificationDestination(tap, session?.user?.id ?? null);
      if (!destination.target) return;
      // سطر صغير بيختفي لوحده بدل مودال: المستخدم بس يعرف ليه الشاشة اللي
      // طلبها مش متاحة، ويكمّل من الشاشة اللي وصلها.
      if (destination.notice)
        Toast.show({
          type: "info",
          text1: destination.notice.title,
          text2: destination.notice.message,
        });
      const resolvedTap: NotificationTap = {
        ...tap,
        target: destination.target,
        params: { ...(tap.params ?? {}), ...(destination.target.params ?? {}) },
      };
      tap = resolvedTap;

      // الضغط ممكن ييجي والتطبيق لسه بيفتح (الملاح مش جاهز)، وكان النداء
      // بيضيع في صمت والتطبيق يفضل على آخر شاشة. بنعيد المحاولة لحد ما يبقى
      // جاهز.
      const openTarget = () => {
        if (!tap.target) return;
        const target = tap.target;
        let attempts = 0;
        const go = () => {
          attempts += 1;
          if (!navigationRef.isReady()) {
            if (attempts <= 12) setTimeout(go, 250);
            return;
          }
          if (target.kind === "tab") {
            navigationRef.navigate("MainApp", {
              screen: "Tabs",
              params: { screen: target.route, params: target.params },
            } as never);
            return;
          }
          navigationRef.navigate("MainApp", {
            screen: target.route,
            params: target.params,
          } as never);
        };
        go();
      };

      // إشعار «بطل جديد»: اللي لسه ما عملش سحب مش عنده البطل محليًا، وكان
      // الضغط بيفتح صفحة فاضية. دلوقتي بنجيب بياناته الأول، ولو مش موجود
      // بنعمل مزامنة للقايمة، ولو برضه مش موجود بنفتح قايمة الأبطال مع رسالة.
      const heroId =
        tap.target?.route === "HeroDetail" ? String(tap.params?.heroId ?? "").trim() : "";
      if (!heroId || heroIsLocal(heroId)) {
        openTarget();
        return;
      }

      void (async () => {
        try {
          await dispatch(fetchHeroDetail(heroId)).unwrap();
        } catch {
          // الشبكة وقعت أو البطل مش على السيرفر — بنكمّل على الخطوة اللي بعدها.
        }
        if (heroIsLocal(heroId)) {
          openTarget();
          return;
        }
        try {
          await dispatch(fetchHeroes(null)).unwrap();
        } catch {
          // نفس الحكاية: بنكمّل للبديل بدل ما الضغط يضيع في صمت.
        }
        if (heroIsLocal(heroId)) {
          openTarget();
          return;
        }
        navigationRef.navigate("MainApp", { screen: "HeroesList" } as never);
        showAppAlert(
          "فيه بطل جديد",
          "نزل هذا البطل في تحديث بيانات اللعبة. اسحب قائمة الأبطال لأسفل لتحديثها فتجدَه.",
        );
      })();
    },
    [dispatch, heroIsLocal, navigationRef, session?.user?.id],
  );

  useEffect(() => {
    if (!session?.user.id || !navigationReady) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    // إشعار التذكير اليومي: واحد بس في اليوم، بيتجدول محليًا من مكتبة الرسائل.
    void scheduleDailyReminder({
      heroes: (heroesForReminder ?? []).map((hero) => ({
        id: hero.id,
        name: localizedText(hero.name, ""),
      })),
      items: (itemsForReminder ?? []).map((item) => ({
        id: item.id,
        name: localizedText(item.name, ""),
      })),
      arcana: (arcanaForReminder ?? []).map((row) => ({
        id: row.id,
        name: localizedText(row.name, ""),
      })),
      spells: (spellsForReminder ?? []).map((row) => ({
        id: row.id,
        name: localizedText(row.name, ""),
      })),
    });

    void initializePushNotifications(session.user.id, handleNotificationTap).then((cleanup) => {
      if (cancelled) cleanup();
      else unsubscribe = cleanup;
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [session?.user.id, navigationReady, handleNotificationTap]);

  // إشعار فتح التطبيق: بنتنقل للوجهة **قبل** ما شاشة الافتتاح تتشال، فالفلاش
  // اللي كان بيحصل (هوم → تحويل بعد ~٣ ثواني) مابقاش موجود.
  useEffect(() => {
    if (!navigationReady) return;
    let cancelled = false;
    void (async () => {
      try {
        const tap = await consumePrimedTap();
        if (!cancelled && tap && session?.user?.id) await handleNotificationTap(tap);
      } finally {
        // الوجهة تترسم تحت شاشة الافتتاح قبل ما نشيلها: بنستنى التفاعلات
        // (تركيب الشاشة الأولى وتحميل صورها) وبعدها فريمين — الفريم الواحد
        // كان بيوصل قبل ما الهوم يتقفل، فبيبان فراغ بين اللودر والمحتوى.
        InteractionManager.runAfterInteractions(() => {
          requestAnimationFrame(() => requestAnimationFrame(() => markInitialNavigationSettled()));
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigationReady, session?.user?.id, handleNotificationTap]);

  // زرار رجوع النظام (أندرويد الفيزيائي / رجوع المتصفح): خطوة لورا، ولو إحنا
  // على الهوم بيطلع كونفيرم الخروج.
  const { confirmVisible, setConfirmVisible, exitApp } = useSystemBack(
    navigationRef,
    navigationReady && isInitialized,
  );

  // الرجوع من الخلفية: أقل من ١٠ دقايق بنفضل في نفس الشاشة، أكتر بنفتح من الأول.
  const handleLongAway = useCallback(() => {
    // مفيش أي reset هنا. قبل كده كان بيرجّع الجذر للرئيسية بعد ١٠ دقايق في
    // الخلفية — يعني المستخدم يلاقي نفسه في الهوم غصب عنه وهو كان واقف على
    // شاشة تانية. الستاك بيفضل زي ما هو، والبيانات بتتحدث لوحدها من الشبكة.
    // (طلب طارق: مفيش مسار يرجّع المستخدم للهوم من غير ما يطلبه.)
  }, []);
  const { resuming } = useAppResume(handleLongAway);
  // البيل هو اللي بيرسم «جاري إعادة الاتصال…»، فبنبلّغه بالحالة بدل ما الشاشة
  // ترسم شريط لوحدها.
  useEffect(() => {
    setResuming(resuming);
    return () => setResuming(false);
  }, [resuming]);

  // استعادة آخر شاشة بعد أي reload: بنروح لها مرة واحدة بس، وبس لو التطبيق
  // لسه واقف على الشاشة الافتراضية (يعني المستخدم ما بدأش يتنقل بنفسه).
  const restoredRoute = React.useRef(false);
  useEffect(() => {
    if (!navigationReady || restoredRoute.current) return;
    restoredRoute.current = true;
    void (async () => {
      // أول تشغيل: مفيش «شاشة سابقة» أصلًا، والمطلوب إن التحميل الأول يخلّص
      // ويوصل على الرئيسية نضيفة. الاستعادة تبقى للـreload في الاستخدام
      // العادي بس (طلب طارق ٢٣ ديسمبر).
      let firstRunDone: string | null = null;
      try {
        firstRunDone = await AsyncStorage.getItem(FIRST_RUN_DONE_KEY);
      } catch {
        firstRunDone = null;
      }
      if (firstRunDone !== "1") return;
      // cold start (التطبيق كان مقفول أو النظام قتله): بنفتح على الرئيسية دايمًا
      // ونمسح آخر شاشة. الاسترجاع مسموح بس لما يكون فيه reload من جوه التطبيق.
      const warm = await consumeWarmReload();
      if (!warm) {
        await clearLastRoute();
        return;
      }
      const saved = await readLastRoute();
      if (!saved) return;
      const current = navigationRef.getCurrentRoute?.();
      // مابنسترجعش لو المستخدم بدأ يتنقل بنفسه.
      const defaultRoutes = ["MainApp", "GuestApp", "Tabs", "الرئيسية"];
      const currentName = current?.name ? String(current.name) : "";
      if (currentName && !defaultRoutes.includes(currentName)) return;
      // الزائر جذره GuestApp والمسجل MainApp — بنروح للشاشة جوه اللي موجود.
      const names = navigationRef.getRootState()?.routeNames ?? [];
      const host = names.includes("MainApp")
        ? "MainApp"
        : names.includes("GuestApp")
          ? "GuestApp"
          : null;
      if (!host) return;
      navigationRef.navigate(host, {
        screen: saved.name,
        params: saved.params,
      } as never);
    })();
  }, [navigationReady]);

  // قيمة ثابتة عشان الإيفكت ميعتمدش على كائن الـsession اللي بيتغيّر مع كل تجديد توكن.
  const sessionUserId = session?.user?.id;
  useEffect(() => {
    if (!sessionUserId || profileStatus !== "succeeded" || !profileComplete || !navigationReady)
      return;
    let active = true;
    consumeHeroesVotingRedirect()
      .then((shouldReturnToHeroes) => {
        if (active && shouldReturnToHeroes) {
          navigationRef.navigate("MainApp", { screen: "HeroesList" });
        }
      })
      .catch((error: unknown) => {
        console.warn("تعذر استعادة وجهة الأبطال بعد تسجيل الدخول:", error);
      });
    return () => {
      active = false;
    };
  }, [sessionUserId, profileStatus, profileComplete, navigationReady, navigationRef]);
  return (
    <>
      <NavigationContainer
        // ثيم التنقل بلون خلفية التطبيق: react-native-screens بيرسم خلفية
        // الحاوية من الثيم ده، وبما إن edge-to-edge بيسيب شريط النظام شفاف،
        // ده اللون اللي بيبان وراه — بدل الأبيض الافتراضي بتاع react-navigation.
        theme={navigationTheme}
        ref={navigationRef}
        onReady={() => setNavigationReady(true)}
        // سجل الأخطاء بياخد اسم الشاشة من هنا عشان البصمة تفرّق بين نفس
        // الخطأ في شاشة وشاشة تانية.
        onStateChange={() => {
          const route = navigationRef.getCurrentRoute?.();
          setCurrentScreen(route?.name ?? null);
          // بنحفظ آخر شاشة عشان أي reload يرجع لها بدل الهوم.
          if (route?.name) void saveLastRoute(route.name, route.params);
        }}
      >
        <Stack.Navigator
          key={session ? "app-stack" : "auth-stack"}
          // نفس الشريط الأرضي المشترك: شاشات الدخول/التسجيل/الأونبوردنج
          // مالهاش تاب بار، فمن غير الطبقة دي المحتوى كان بيبان ورا أزرار
          // النظام فيها كمان.
          screenLayout={screenLayout}
          screenOptions={{ headerShown: false }}
        >
          {/* --- استعادة كلمة المرور: شاشة واحدة بس --- */}
          {recoveryMode ? (
            <Stack.Screen name="ResetPassword">
              {() => (
                <ResetPasswordScreen
                  onDone={() => {
                    writeRecoveryFlag(false);
                    setRecoveryMode(false);
                  }}
                />
              )}
            </Stack.Screen>
          ) : null}
          {/* --- الحالة الأولى: التحميل --- */}
          {/* فحص الجلسة مش بوابة: الشجرة بتترسم أول ما التخزين المحلي يقرأ
              (بوابة AppShell)، والجلسة بتتأكد في الخلفية وبتودّي على
              MainApp/الأونبوردنج أول ما توصل. اللي فاضل هنا حاجتين محليتين:
              مهلة الافتتاح (ثانيتين) وحالة «مسجل دخول وصفّه ماوصلش». */}
          {recoveryMode ? null : splashHold ||
            (session && !profile && profileRetries.current < 5) ? (
            <Stack.Screen name="Splash" component={SplashScreen} />
          ) : session && !profile ? (
            /* --- مسجل دخول بس صف البروفايل مااتعملش: نقول السبب بدل ما يبقى زائر --- */
            <Stack.Screen name="ProfileSetup">
              {() => (
                <ProfileSetupScreen
                  message={profileError}
                  retrying={profileStatus === "loading"}
                  onRetry={() => {
                    profileRetries.current = 0;
                    dispatch(fetchProfile({ user: session.user, lastSync: null }));
                  }}
                  onSignOut={() => {
                    void signOut();
                  }}
                />
              )}
            </Stack.Screen>
          ) : /* --- الحالة الثانية: مسجل الدخول --- */
          session && profile ? (
            profile.is_banned ? (
              <Stack.Screen name="Splash" component={BannedScreen} />
            ) : profileComplete ? (
              <Stack.Screen name="MainApp" component={StackNavigator} />
            ) : (
              <Stack.Screen name="Onboarding" component={OnboardingNavigator} />
            )
          ) : (
            /* --- الحالة الثالثة: زائر --- */
            // ✨ **التصحيح هنا: نضع MainApp أولاً ليكون الشاشة الافتراضية للزائر** ✨
            <>
              <Stack.Screen name="GuestApp" component={StackNavigator} />
              <Stack.Screen
                name="Auth"
                component={AuthScreen}
                options={{ presentation: "modal" }}
              />
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="SignUp" component={SignUpScreen} />
              <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              <Stack.Screen name="RecoveryCode" component={RecoveryCodeScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
      {/* مودال التحديث: بيظهر بس لو فيه إصدار أحدث على السوبابيز وفيه نت. */}
      <UpdateAvailableModal />
      {/* كونفيرم الخروج من التطبيق: بيطلع بس لما زرار رجوع النظام يوصل للهوم. */}
      <ConfirmationModal
        visible={confirmVisible}
        title="الخروج من التطبيق"
        message="هل أنت متأكد من رغبتك في الخروج من التطبيق؟"
        confirmText="خروج"
        cancelText="إلغاء"
        destructive
        onConfirm={() => {
          setConfirmVisible(false);
          exitApp();
        }}
        onCancel={() => setConfirmVisible(false)}
      />
      {/* بانر الرجوع من الخلفية. */}
    </>
  );
}
