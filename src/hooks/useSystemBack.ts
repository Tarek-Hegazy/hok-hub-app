// src/hooks/useSystemBack.ts
//
// زرار الرجوع بتاع النظام (أندرويد: الزرار الفيزيائي/الإيماءة، الويب: زرار
// رجوع المتصفح) بيرجع خطوة واحدة في الستاك. لما ميبقاش فيه حاجة نرجع لها
// (إحنا على الهوم) بيطلع كونفيرم الخروج بدل ما التطبيق يتقفل فجأة.
//
// مش بنلمس سهم الرجوع اللي جوه التطبيق (CustomHeader) — ده شغال زي ما هو.

import { useCallback, useEffect, useState } from "react";
import { BackHandler, Platform } from "react-native";
import { finishAndRemoveTask } from "../../modules/hok-app-exit";
import type { NavigationContainerRefWithCurrent } from "@react-navigation/native";
import type { RootStackParamList } from "../navigation/types";

export function useSystemBack(
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
  enabled: boolean,
) {
  const [confirmVisible, setConfirmVisible] = useState(false);

  const exitApp = useCallback(() => {
    if (Platform.OS === "android") {
      // إغلاق حقيقي: بنشيل المهمة من «التطبيقات المفتوحة» مش بس بنقفل الشاشة.
      if (finishAndRemoveTask()) return;
      BackHandler.exitApp();
      return;
    }
    if (Platform.OS === "web" && typeof window !== "undefined") {
      // المتصفح مش بيسمح لسكربت يقفل التاب اللي المستخدم فتحه بنفسه، فبنحاول
      // ونرجع للصفحة اللي قبلنا لو المحاولة اترفضت.
      window.close();
      if (!window.closed) window.history.go(-2);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const stepBack = (): boolean => {
      if (navigationRef.isReady() && navigationRef.canGoBack()) {
        navigationRef.goBack();
        return true;
      }
      setConfirmVisible(true);
      return true;
    };

    const cleanups: (() => void)[] = [];

    if (Platform.OS === "android") {
      const sub = BackHandler.addEventListener("hardwareBackPress", stepBack);
      cleanups.push(() => sub.remove());
    }

    if (Platform.OS === "web" && typeof window !== "undefined") {
      // نقطة زيادة في التاريخ: أول ضغطة رجوع مابتطلعش من التطبيق، بتوصل لنا.
      const pushSentinel = () => {
        window.history.pushState({ hokBackGuard: true }, "");
      };
      pushSentinel();
      const onPopState = () => {
        stepBack();
        pushSentinel();
      };
      window.addEventListener("popstate", onPopState);
      cleanups.push(() => window.removeEventListener("popstate", onPopState));
    }

    return () => cleanups.forEach((fn) => fn());
  }, [enabled, navigationRef]);

  return { confirmVisible, setConfirmVisible, exitApp };
}
