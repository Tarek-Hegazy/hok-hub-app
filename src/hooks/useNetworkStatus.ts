// src/hooks/useNetworkStatus.ts

import { useState, useEffect } from "react";
import NetInfo from "@react-native-community/netinfo";

export const useNetworkStatus = () => {
  // نبدأ بافتراض أن المستخدم متصل بالإنترنت
  const [isConnected, setIsConnected] = useState<boolean | null>(true);

  useEffect(() => {
    // NetInfo.addEventListener يقوم بإنشاء "مستمع" يراقب حالة الشبكة
    const unsubscribe = NetInfo.addEventListener((state) => {
      // عندما تتغير الحالة، نقوم بتحديث المتغير الخاص بنا
      setIsConnected(state.isConnected);
    });

    // دالة التنظيف: عند إغلاق المكون، يتم إلغاء الاشتراك لمنع تسرب الذاكرة
    return () => {
      unsubscribe();
    };
  }, []); // [] تعني أن هذا التأثير يعمل مرة واحدة فقط عند بدء تشغيل المكون

  return isConnected;
};
