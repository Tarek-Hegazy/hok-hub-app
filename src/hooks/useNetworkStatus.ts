// src/hooks/useNetworkStatus.ts
//
// بيرجّع true/false/null. المصدر مش NetInfo لوحده: NetInfo بيقول «متوصل
// بشبكة» بس، وممكن الشبكة دي مفيهاش إنترنت. الفحص الحقيقي في internetProbe
// (طلب صغير على Supabase بتايم آوت ٤ ثواني)، والفحص بيحصل: عند فتح التطبيق،
// عند رجوعه من الخلفية، كل ٤٥ ثانية، وأول ما أي طلب شبكة يفشل.

import { useEffect, useState } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { checkInternet, getInternetStatus, subscribeInternetStatus } from "../lib/internetProbe";
import { subscribeNetworkHealth } from "../lib/networkHealth";

export const useNetworkStatus = () => {
  const [isConnected, setIsConnected] = useState<boolean | null>(() => {
    const known = getInternetStatus();
    return known ? known !== "offline" : true;
  });

  useEffect(() => {
    const unsubscribeStatus = subscribeInternetStatus((status) => {
      setIsConnected(status !== "offline");
    });

    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      // لو الجهاز نفسه شايل الشبكة، أو الشبكة معلنة إنها مش موصّلة بالإنترنت
      // — الحالة أوفلاين على طول من غير ما نستنى الفحص.
      if (state.isConnected === false || state.isInternetReachable === false) {
        setIsConnected(false);
        return;
      }
      // متوصل بشبكة: لازم نتحقق إن النت شغال فعلاً.
      void checkInternet();
    });

    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkInternet(true);
    });

    // أي فشل شبكة متكرر من الطلبات = بنعيد الفحص فورًا.
    const unsubscribeHealth = subscribeNetworkHealth((degraded) => {
      if (degraded) void checkInternet(true);
    });

    return () => {
      unsubscribeStatus();
      unsubscribeNetInfo();
      appStateSub.remove();
      unsubscribeHealth();
    };
  }, []);

  return isConnected;
};
