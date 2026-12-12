// src/navigation/RootNavigator.tsx

import React, { useCallback, useEffect, useState } from "react";
import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { RootStackParamList } from "./types";

// ... (استيراد كل شاشاتك)
import StackNavigator from "./StackNavigator";
import OnboardingNavigator from "./OnboardingNavigator";
import AuthScreen from "../screens/auth/AuthScreen";
import LoginScreen from "../screens/auth/LoginScreen";
import SignUpScreen from "../screens/auth/SignUpScreen";
import SplashScreen from "../screens/SplashScreen";
import { consumeHeroesVotingRedirect } from "../services/postAuthRedirect";
import { CommunityNotificationTap, initializePushNotifications } from "../services/pushNotifications";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const session = useSelector((state: RootState) => state.auth.session);
  const isInitialized = useSelector(
    (state: RootState) => state.auth.isInitialized
  );
  const profile = useSelector((state: RootState) => state.profile.profile);
  const profileStatus = useSelector((state: RootState) => state.profile.status);
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [navigationReady, setNavigationReady] = useState(false);
  const profileComplete = Boolean(profile?.tags && Object.keys(profile.tags).length > 0);

  const handleCommunityNotificationTap = useCallback((tap: CommunityNotificationTap) => {
    if (tap.screen !== "Community") return;
    navigationRef.navigate("MainApp", {
      screen: "Tabs",
      params: { screen: "Community", params: { eventId: tap.eventId } },
    });
  }, [navigationRef]);

  useEffect(() => {
    if (!session?.user.id || !navigationReady) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void initializePushNotifications(session.user.id, handleCommunityNotificationTap)
      .then((cleanup) => { if (cancelled) cleanup(); else unsubscribe = cleanup; });
    return () => { cancelled = true; unsubscribe?.(); };
  }, [session?.user.id, navigationReady, handleCommunityNotificationTap]);

  useEffect(() => {
    if (!session || profileStatus !== "succeeded" || !profileComplete || !navigationReady) return;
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
    return () => { active = false; };
  }, [session?.user.id, profileStatus, profileComplete, navigationReady, navigationRef]);
  // ✨✨✨ ضيف سطر الطباعة ده هنا ✨✨✨
  // console.log({
  //   isInitialized,
  //   session: !!session, // عشان نعرض true/false بس
  //   profileStatus,
  //   profile, // هنشوف شكل البروفايل بالظبط
  //   hasTags: profile?.tags?.length > 0, // هيطبع true أو false أو undefined
  // });
  // 👆
  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => setNavigationReady(true)}
    >
      <Stack.Navigator
        key={session ? "app-stack" : "auth-stack"}
        screenOptions={{ headerShown: false }}
      >
        {/* --- الحالة الأولى: التحميل --- */}
        {!isInitialized || (session && profileStatus === "loading") ? (
          <Stack.Screen name="Splash" component={SplashScreen} />
        ) : /* --- الحالة الثانية: مسجل الدخول --- */
        session && profile ? (
          profile.tags && Object.keys(profile.tags).length > 0 ? (
            <Stack.Screen name="MainApp" component={StackNavigator} />
          ) : (
            <Stack.Screen name="Onboarding" component={OnboardingNavigator} />
          )
        ) : (
          /* --- الحالة الثالثة: زائر --- */
          // ✨ **التصحيح هنا: نضع MainApp أولاً ليكون الشاشة الافتراضية للزائر** ✨
          <>
            <Stack.Screen name="MainApp" component={StackNavigator} />
            <Stack.Screen
              name="Auth"
              component={AuthScreen}
              options={{ presentation: "modal" }}
            />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
