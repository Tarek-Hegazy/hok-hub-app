// src/hooks/useKeyboardVisible.ts
//
// بيرجّع true لما الكيبورد يبقى مفتوح، على الموبايل والويب.
// الموبايل: أحداث Keyboard الرسمية (willShow/WillHide على iOS، DidShow/DidHide على أندرويد).
// الويب (متصفح الموبايل): مفيش أحداث كيبورد، فبنقيس فرق الارتفاع بين
// window.innerHeight وvisualViewport.height — فرق أكبر من 120px يعني كيبورد.
// كل المستمعين بيتشالوا عند الـunmount.

import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export function useKeyboardVisible(threshold = 120): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web") {
      if (typeof window === "undefined") return;
      const viewport = (window as unknown as { visualViewport?: VisualViewport })
        .visualViewport as {
        height: number;
        addEventListener: (t: string, l: () => void) => void;
        removeEventListener: (t: string, l: () => void) => void;
      } | null;
      if (!viewport) return;

      const check = () => {
        const hidden = window.innerHeight - viewport.height;
        setVisible(hidden > threshold);
      };

      viewport.addEventListener("resize", check);
      viewport.addEventListener("scroll", check);
      window.addEventListener("orientationchange", check);
      check();

      return () => {
        viewport.removeEventListener("resize", check);
        viewport.removeEventListener("scroll", check);
        window.removeEventListener("orientationchange", check);
      };
    }

    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => setVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [threshold]);

  return visible;
}

export default useKeyboardVisible;
