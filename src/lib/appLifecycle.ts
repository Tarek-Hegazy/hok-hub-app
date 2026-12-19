// src/lib/appLifecycle.ts
//
// حالة دورة حياة التطبيق في مكان واحد. قبل كده كل شاشة كانت بتعمل
// AppState.addEventListener لوحدها، ومحدش كان عارف «إحنا في الخلفية دلوقتي؟»
// من غير ما يشترك بنفسه — فالمؤقتات كانت بتفضل شغالة في الخلفية بتسحب داتا.
//
// على الويب react-native-web بيترجم AppState لـvisibilitychange، فالمصدر واحد
// للاتنين ومحتاجناش أي مكتبة زيادة.

import { AppState, AppStateStatus } from "react-native";

/** بعد قد إيه في الخلفية بنعتبر الرجوع «فتح من الأول». */
export const BACKGROUND_RESET_MS = 10 * 60 * 1000;

let current: AppStateStatus = AppState.currentState ?? "active";
const listeners = new Set<(state: AppStateStatus) => void>();

AppState.addEventListener("change", (next) => {
  if (next === current) return;
  current = next;
  listeners.forEach((fn) => {
    try {
      fn(next);
    } catch {
      // مستمع واقع ميفضلش يمنع الباقيين.
    }
  });
});

export function getAppState(): AppStateStatus {
  return current;
}

/** true لما التطبيق يكون في المقدمة. المؤقتات بتسأل عليها قبل ما تسحب داتا. */
export function isAppActive(): boolean {
  return current === "active";
}

export function subscribeAppState(fn: (state: AppStateStatus) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
