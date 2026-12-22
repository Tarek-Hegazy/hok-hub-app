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
      // «الجهاز مالوش شبكة خالص» (طيران/واي فاي مقفول) — دليل كافي، أوفلاين.
      if (state.isConnected === false) {
        setIsConnected(false);
        return;
      }
      // «الشبكة موجودة بس NetInfo بيقول مش موصّلة بالإنترنت» — ده مش دليل:
      // NetInfo بيسأل جوجل، وساعات السؤال ده بيفشل والنت شغال. بنسيب الفحص
      // الحقيقي (طلب على سوبابيز) هو اللي يحكم.
      void checkInternet(state.isInternetReachable === false);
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
