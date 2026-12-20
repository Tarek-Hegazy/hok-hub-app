import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TAB_BAR_HEIGHT } from "../theme/layout";

/**
 * مسافة أي زر أساسي عايم فوق شريط التابات وبار الجيستشر في نفس الوقت.
 * أرضية ١٦px لو الجهاز رجّع inset = ٠ (بيحصل في بعض الأجهزة/الأوضاع)،
 * فمفيش زرار يقدر يقع تحت بار الجيستشر.
 */
export default function useBottomActionOffset(extra = 16) {
  const insets = useSafeAreaInsets();
  const gestureBar = Math.max(insets.bottom, 16);
  return gestureBar + TAB_BAR_HEIGHT + extra;
}
