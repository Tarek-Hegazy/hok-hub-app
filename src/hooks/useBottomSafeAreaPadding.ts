import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Adds a small navigation-bar floor when Android reports a zero inset. */
export function useBottomSafeAreaPadding(minimum = 12): number {
  const { bottom } = useSafeAreaInsets();
  return Math.max(bottom, minimum);
}
