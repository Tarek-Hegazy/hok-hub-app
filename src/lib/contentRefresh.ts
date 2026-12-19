// src/lib/contentRefresh.ts
//
// قناة صغيرة داخل التطبيق: لما الداتا اللي الأدمن بيعدّلها تتغير (أبطال، أقسام،
// نصوص، كاروسيل) بنبلّغ كل الشاشات المفتوحة تعيد القراءة. من غير ده، التحديث
// كان بيوصل لما المستخدم يخرج ويرجع للشاشة بس.

type Topic = "heroes" | "sections" | "strings" | "carousel";

const listeners: Record<Topic, Set<() => void>> = {
  heroes: new Set(),
  sections: new Set(),
  strings: new Set(),
  carousel: new Set(),
};

export function subscribeContent(topic: Topic, listener: () => void): () => void {
  listeners[topic].add(listener);
  return () => {
    listeners[topic].delete(listener);
  };
}

export function notifyContentChanged(topic: Topic): void {
  listeners[topic].forEach((listener) => {
    try {
      listener();
    } catch {
      // شاشة اتفصلت في النص: مش مشكلة الشاشات التانية.
    }
  });
}
