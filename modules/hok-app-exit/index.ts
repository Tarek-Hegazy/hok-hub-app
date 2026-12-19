// modules/hok-app-exit/index.ts
//
// إغلاق التطبيق من جذوره على أندرويد (finishAndRemoveTask). على الويب/iOS
// بيرجع false عشان الشاشة تعرف تتعامل بالطريقة القديمة.
import { Platform } from "react-native";

type HokAppExitModule = {
  finishAndRemoveTask: () => boolean;
};

let native: HokAppExitModule | null = null;
if (Platform.OS === "android") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { requireNativeModule } = require("expo-modules-core");
    native = requireNativeModule("HokAppExit") as HokAppExitModule;
  } catch {
    native = null;
  }
}

export function finishAndRemoveTask(): boolean {
  if (!native) return false;
  try {
    return native.finishAndRemoveTask();
  } catch {
    return false;
  }
}
