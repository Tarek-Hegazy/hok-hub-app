// src/lib/reconnectBus.ts
//
// مستمع واحد لحالة الشبكة على مستوى التطبيق: لما النت يرجع، كل اللي فشل
// بسبب الأوفلاين بيتنادى تاني من غير ما المستخدم يقفل التطبيق أو يعمل reload.
//
// الشاشات بتسجّل دالة إعادة التحميل بتاعتها هنا، والـbus بيناديها كلها مرة
// واحدة عند الرجوع. اللي مش مسجّل بياخد نسخة جديدة من الداتا عن طريق الستور
// (fetchHeroes/fetchProfile/…) اللي بتتنادى في ConnectionPill.

type Listener = () => void;

const listeners = new Set<Listener>();

/** بيسجّل إعادة تحميل، وبيرجّع دالة إلغاء التسجيل. */
export function subscribeReconnect(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** بينادي كل المسجّلين. بيستخدمه مستمع الشبكة بس. */
export function emitReconnect(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // إعادة تحميل شاشة واحدة مايوقفش الباقي.
    }
  });
}
