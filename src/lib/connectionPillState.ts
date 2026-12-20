// src/lib/connectionPillState.ts
//
// إشارة صغيرة بين RootNavigator (اللي عنده useAppResume) وبيل حالة الاتصال:
// «إحنا راجعين من الخلفية وبنعيد السحب دلوقتي». البيل هو المكان الوحيد اللي
// بيرسم حالة الاتصال، فالإشارة بتتبعت له بدل ما كل واحد يرسم شريطه.

type Listener = (resuming: boolean) => void;

let resuming = false;
const listeners = new Set<Listener>();

export function isResuming(): boolean {
  return resuming;
}

export function setResuming(next: boolean): void {
  if (resuming === next) return;
  resuming = next;
  listeners.forEach((listener) => {
    try {
      listener(resuming);
    } catch {
      // مستمع بايظ مايوقفش الباقي.
    }
  });
}

export function subscribeResuming(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
