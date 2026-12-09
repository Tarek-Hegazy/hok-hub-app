import "react-native-gesture-handler";
import "react-native-get-random-values";
import React, {
  Component,
  ErrorInfo,
  ReactNode,
  useEffect,
  useRef,
} from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
// 🔹 1. استيراد دال>ة التنقل والـ Ref
import RootNavigator from "./src/navigation/RootNavigator";
import { StatusBar } from "expo-status-bar";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import { useFonts } from "expo-font";
import {
  APP_FONT,
  APP_FONT_ALIASES,
  APP_FONT_ASSETS,
} from "./src/theme/typography";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast, { BaseToastProps } from "react-native-toast-message";
import { Provider, useDispatch, useSelector } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { store, persistor, AppDispatch, RootState } from "./src/store/store";
import { ThemeProvider, useTheme } from "./src/context/ThemeContext";
import { darkColors } from "./src/theme/theme";
import { supabase } from "./src/lib/supabaseClient";
import { setSession } from "./src/store/slices/authSlice";
import { fetchProfile, clearProfile } from "./src/store/slices/profileSlice";
import "react-native-url-polyfill/auto";

import { fetchVideoViews } from "./src/store/slices/videoViewsSlice";
import { RealtimeChannel } from "@supabase/supabase-js"; // ١
import { fetchAllBackgroundData } from "./src/store/slices/backgroundsSlice"; // استيراد fetchAllBackgroundData
import { fetchSectionViews } from "./src/store/slices/sectionViewsSlice";
import { fetchAllColorData } from "./src/store/slices/colorsSlice";
import { fetchAllFontData } from "./src/store/slices/fontsSlice";
import { fetchAllBorderData } from "./src/store/slices/bordersSlice";
import { fetchActiveEvents } from "./src/store/slices/eventsSlice";
import { ToastCard } from "./src/components/shared/ToastCard"; //
import { fetchAllPaymentOptions } from "./src/store/slices/paymentOptionsSlice";
import { fetchAllChargeOffers } from "./src/store/slices/chargeOffersSlice";
import { fetchCarousel } from "./src/store/slices/carouselSlice";

// ✨✨✨ تم تعديل هذه الدالة بالكامل ✨✨✨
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
        console.log("Auth state changed: Logged in. Fetching fresh profile...");
        dispatch(fetchProfile({ user: session.user, lastSync: null }));
      } else {
        // عند تسجيل الخروج، قم بمسح البروفايل
        console.log("Auth state changed: Logged out. Clearing profile.");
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
  const user = useSelector((state: RootState) => state.auth.session?.user);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    console.log("📡 [Realtime] Initializing listeners setup...");

    // مصفوفة لتخزين كل القنوات لسهولة التنظيف
    const allChannels: RealtimeChannel[] = [];

    const setupRealtime = () => {
      // --- المستمعات العامة (تعمل دائمًا) ---
      console.log("📡 [Realtime] Setting up public listeners...");

      // متجر الخلفيات
      allChannels.push(
        supabase
          .channel("public:profile_backgrounds")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "profile_backgrounds" },
            () => {
              console.log("🔔 [Realtime] Backgrounds store updated!");
              if (userRef.current)
                dispatch(fetchAllBackgroundData(userRef.current.id));
            },
          )
          .subscribe(),
      );
      // متجر الألوان
      allChannels.push(
        supabase
          .channel("public:profile_name_colors")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "profile_name_colors" },
            () => {
              console.log("🔔 [Realtime] Colors store updated!");
              if (userRef.current)
                dispatch(fetchAllColorData(userRef.current.id));
            },
          )
          .subscribe(),
      );
      // متجر الخطوط
      allChannels.push(
        supabase
          .channel("public:profile_name_fonts")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "profile_name_fonts" },
            () => {
              console.log("🔔 [Realtime] Fonts store updated!");
              if (userRef.current)
                dispatch(fetchAllFontData(userRef.current.id));
            },
          )
          .subscribe(),
      );
      // متجر الإطارات
      allChannels.push(
        supabase
          .channel("public:profile_avatar_borders")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "profile_avatar_borders" },
            () => {
              console.log("🔔 [Realtime] Borders store updated!");
              if (userRef.current)
                dispatch(fetchAllBorderData(userRef.current.id));
            },
          )
          .subscribe(),
      );
      // عداد مشاهدات الفيديو
      allChannels.push(
        supabase
          .channel("public:video_views")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "video_views" },
            () => {
              console.log("🔔 [Realtime] Video views updated!");
              dispatch(fetchVideoViews());
            },
          )
          .subscribe(),
      );
      // عداد مشاهدات الأقسام
      allChannels.push(
        supabase
          .channel("public:section_views")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "section_views" },
            () => {
              console.log("🔔 [Realtime] Section views updated!");
              dispatch(fetchSectionViews());
            },
          )
          .subscribe(),
      );

      allChannels.push(
        supabase
          .channel("public:app_promotions")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "app_promotions" },
            (payload) => {
              console.log("🔔 [Realtime] App Promotions updated!");
              dispatch(fetchActiveEvents());
            },
          )
          .subscribe(),
      );

      allChannels.push(
        supabase
          .channel("public:payment_options")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "payment_options" },
            (payload) => {
              console.log("🔔 [Realtime] Payment Options updated!");
              dispatch(fetchAllPaymentOptions());
            },
          )
          .subscribe(),
      );

      // عروض الشحن
      allChannels.push(
        supabase
          .channel("public:charge_offers")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "charge_offers" },
            (payload) => {
              console.log("🔔 [Realtime] Charge Offers updated!");
              dispatch(fetchAllChargeOffers());
            },
          )
          .subscribe(),
      );
      if (userRef.current) {
        console.log(
          `📡 [Realtime] Setting up private listeners for user: ${userRef.current.id}`,
        );
        const userId = userRef.current.id;

        // تحديثات البروفايل
        allChannels.push(
          supabase
            .channel("public:profiles")
            .on(
              "postgres_changes",
              {
                event: "*",
                schema: "public",
                table: "profiles",
                filter: `id=eq.${userId}`,
              },
              () => {
                console.log("🔔 [Realtime] Profile updated!");
                if (userRef.current)
                  dispatch(
                    fetchProfile({ user: userRef.current, lastSync: null }),
                  );
              },
            )
            .subscribe(),
        );
        allChannels.push(
          supabase
            .channel("public:user_owned_backgrounds")
            .on(
              "postgres_changes",
              {
                event: "*",
                schema: "public",
                table: "user_owned_backgrounds",
                filter: `user_id=eq.${userId}`,
              },
              () => {
                console.log("🔔 [Realtime] Owned backgrounds updated!");
                if (userRef.current) dispatch(fetchAllBackgroundData(userId));
              },
            )
            .subscribe(),
        );
      }
    };

    setupRealtime();

    return () => {
      console.log(
        `📡 [Realtime] Unsubscribing from ${allChannels.length} channels.`,
      );
      allChannels.forEach((channel) => supabase.removeChannel(channel));
    };
  }, [dispatch]); // الاعتمادية الصحيحة ليعمل مرة واحدة فقط

  return null;
}

const toastConfig = {
  success: (props: BaseToastProps) => <ToastCard {...props} type="success" />,
  error: (props: BaseToastProps) => <ToastCard {...props} type="error" />,
  info: (props: BaseToastProps) => <ToastCard {...props} type="info" />,
};

function AppContent() {
  const { mode } = useTheme();
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    console.log("App content mounted. Fetching all video views...");
    dispatch(fetchVideoViews());
    dispatch(fetchSectionViews()); // ✅ إضافة
    dispatch(fetchAllColorData("")); // نرسل user.id فارغًا لأن الدالة تتوقعه
    dispatch(fetchAllFontData(""));
    dispatch(fetchAllBorderData(""));
    dispatch(fetchActiveEvents()); // ✨ إضافة
    dispatch(fetchAllPaymentOptions());
    dispatch(fetchAllChargeOffers());
  }, [dispatch]); // الاعتماد على dispatch يضمن أنها تعمل مرة واحدة فقط

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <RootNavigator />
      <AuthManager />
      <RealtimeManager />
      <StatusBar style={mode === "light" ? "dark" : "light"} />
      <Toast config={toastConfig} topOffset={70} visibilityTime={2500} />
    </GestureHandlerRootView>
  );
}

I18nManager.forceRTL(true);

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    [APP_FONT.regular]: APP_FONT_ASSETS.regular,
    [APP_FONT.medium]: APP_FONT_ASSETS.medium,
    [APP_FONT.semibold]: APP_FONT_ASSETS.semibold,
    [APP_FONT.bold]: APP_FONT_ASSETS.bold,
    ...APP_FONT_ALIASES,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={startupStyles.loading}>
        <Text style={startupStyles.loadingText}>Loading HokHub…</Text>
      </View>
    );
  }

  return (
    <AppErrorBoundary>
      <Provider store={store}>
        <PersistGate
          loading={
            <View style={{ flex: 1, backgroundColor: darkColors.background }} />
          }
          persistor={persistor}
        >
          <ThemeProvider>
            <SafeAreaProvider>
              <AppContent />
            </SafeAreaProvider>
          </ThemeProvider>
        </PersistGate>
      </Provider>
    </AppErrorBoundary>
  );
}

interface AppErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("HokHub failed to render:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <View style={startupStyles.error}>
          <Text style={startupStyles.errorTitle}>
            لم يتمكن HokHub من التحميل
          </Text>
          <Text style={startupStyles.errorMessage}>
            حدث خطأ أثناء تحميل التطبيق. يرجى المحاولة مرة أخرى.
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
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F6F0E4",
  },
  loadingText: { color: "#1A2230", fontSize: 16 },
  error: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#F6F0E4",
  },
  errorTitle: {
    color: "#1A2230",
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  errorMessage: {
    color: "#596273",
    fontSize: 15,
    marginTop: 8,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#8F642C",
  },
  retryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
});
