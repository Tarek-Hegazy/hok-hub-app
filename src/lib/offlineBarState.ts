// src/lib/offlineBarState.ts
//
// حالة واحدة مشتركة: هل شريط «لا يوجد اتصال» ظاهر دلوقتي؟
//
// ليه: الشريط بياخد مساحة فوق الشاشة وبيحسب منطقة شريط الحالة جواه، والهيدر
// اللي تحته بيحسب نفس المنطقة تاني — فالنتيجة فراغ كبير فوق الهيدر. الملف ده
// بيخلّي الهيدرين (CustomHeader وPageHeader) يعرفوا إن الشريط ظاهر فيقلّلوا
// مساحة شريط الحالة لـ٣٠٪ منها بدل ما يحسبوها مرتين.

type Listener = (visible: boolean) => void;

let visible = false;
const listeners = new Set<Listener>();

export function isOfflineBarVisible(): boolean {
  return visible;
}

export function setOfflineBarVisible(next: boolean): void {
  if (visible === next) return;
  visible = next;
  listeners.forEach((listener) => {
    try {
      listener(visible);
    } catch {
      // مستمع بايظ مايوقفش الباقي.
    }
  });
}

export function subscribeOfflineBar(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** نسبة مساحة شريط الحالة اللي الهيدر بيحجزها لما شريط الانقطاع ظاهر. */
// الشريط بقى بياخد ارتفاع شريط الحالة كامل (insets.top)، فالهيدر تحته مش
// محتاج يحجز أي جزء منه تاني — كان 0.3 وده كان بيضيف فراغ مكرر.
export const OFFLINE_HEADER_INSET_RATIO = 0;
