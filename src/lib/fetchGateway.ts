// src/lib/fetchGateway.ts
//
// بوابة واحدة للتحميل: أي جدول بيتحمّل مرة واحدة في اللحظة الواحدة.
//
// المشكلة اللي بتحلها: أكتر من شاشة بتنادي نفس دالة التحميل في أول ثانية من
// فتح التطبيق (الرئيسية، الإعدادات، الأدوات، التحميل المسبق، إعادة الاتصال،
// الريال تايم). المخزن لسه فاضي في اللحظة دي، فكل نداء بيعتبر نفسه «مفيش
// نسخة» ويبدأ تنزيل كامل لوحده — فنفس الجدول بينزل مرتين أو تلاتة.
//
// الحل: كل تحميل بيتسجّل بمفتاح (اسم الجدول + الفلتر)، والنداءات اللي بتيجي
// وهو شغال بتستنى نفس الطلب بدل ما تفتح طلب جديد. أول ما التحميل يخلص
// (نجح أو فشل) المفتاح بيتشال، فأول نداء بعده بيعمل فحص نسخة جديد عادي.
//
// ده مش كاش: هو بس بيمنع الشغل المكرر المتزامن. الكاش والإصدارات شغلهم في
// offlineCache و contentVersions و datasetVersion.

const inflight = new Map<string, Promise<unknown>>();

/** بينفّذ `run` مرة واحدة لكل مفتاح في نفس اللحظة، والباقي بيستنى نتيجتها. */
export function dedupeFetch<T>(key: string, run: () => Promise<T>): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const promise = run().finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
}

/** هل المفتاح ده بيتحمّل دلوقتي؟ (للقياس والتشخيص) */
export function isFetchInFlight(key: string): boolean {
  return inflight.has(key);
}

/** عدد التحميلات الشغالة في اللحظة دي. */
export function inflightCount(): number {
  return inflight.size;
}
