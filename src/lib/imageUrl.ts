// src/lib/imageUrl.ts
//
// صور التطبيق بقى ليها نسخة WebP داخلية في bucket images باسم فيه هاش المحتوى
// (`<id>-<hash8>.webp`). اللينك بيتغيّر لما الصورة تتغيّر، والكاش في التطبيق
// مربوط بالرابط — فالصورة الجديدة بتتنزّل والقديمة بتتشال.
//
// القاعدة: لو الصف عنده لينك داخلي بنستخدمه، ولو لأ (صف جديد لسه ما اتعملهوش
// migration) بنرجع للّينك الأصلي زي ما هو. الدالة دي بتعمل ده في مكان واحد
// لكل الجداول اللي بتقرا من loadVersionedDataset.
//
// ملاحظة: السكينز (heroes.skins / hero_skins) مش داخلة هنا بقصد — أونلاين بس
// وممنوع كاش دائم على الجهاز.

/** [عمود اللينك الداخلي, عمود اللينك الأصلي] */
const IMAGE_PAIRS: readonly (readonly [string, string])[] = [
  ["image_webp_url", "image_url"],
  ["full_image_webp_url", "full_image_url"],
  ["icon_webp_url", "icon_url"],
  ["cover_webp_url", "cover_image_url"],
];

/**
 * أصل بديل لنفس الصورة.
 *
 * كل الصور بقت بتتقدّم من worker واحد (hokhub-images.tarek95506.workers.dev).
 * لو الشبكة اللي الجهاز عليها بتمنع الدومين ده، كل الصور في التطبيق بتقع على
 * الفول باك — وده اللي حصل مع مستخدم بيقول إن كل الصور لوجو. نفس الملفات
 * موجودة في bucket `images` على Supabase Storage، فالبديل بيتحسب من نفس المسار.
 */
const IMAGE_PRIMARY_HOST = "hokhub-images.tarek95506.workers.dev";
const IMAGE_FALLBACK_ORIGIN =
  "https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images";

/** صور الكاروسيل متخزنة في bucket community-posts باسمها الأصلي (jpg/png). */
const COMMUNITY_ORIGIN =
  "https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/community-posts";

/**
 * بدائل صور الكاروسيل: نفس الصورة في bucket community-posts.
 *
 * الـworker بيقدّم `/carousel/<name>.webp`، والملف ده مش موجود في bucket
 * `images` (فالـfallback العام بيرجع 400). الأصل موجود في community-posts
 * بامتداد jpg أو png، فبنجرّب الاتنين ورا بعض — وبكده الكاروسيل بيظهر على أي
 * شبكة بتمنع دومين الصور الأساسي بدل ما يفضل فاضي.
 */
export function carouselFallbackUrls(url: string | null | undefined): string[] {
  if (!url) return [];
  try {
    const parsed = new URL(url);
    if (parsed.host !== IMAGE_PRIMARY_HOST) return [];
    const match = parsed.pathname.match(/^\/carousel\/(.+)\.webp$/i);
    if (!match) return [];
    const name = match[1];
    return [`${COMMUNITY_ORIGIN}/carousel/${name}.jpg`, `${COMMUNITY_ORIGIN}/carousel/${name}.png`];
  } catch {
    return [];
  }
}

export function fallbackImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.host !== IMAGE_PRIMARY_HOST) return null;
    return `${IMAGE_FALLBACK_ORIGIN}${parsed.pathname}`;
  } catch {
    return null;
  }
}

/** بيرجّع صف فيه اللينكات الداخلية لو موجودة، أو نفس الصف من غير نسخ. */
export function withWebpImages<T extends Record<string, unknown>>(row: T): T {
  let next: Record<string, unknown> | null = null;
  for (const [webpKey, key] of IMAGE_PAIRS) {
    const value = row[webpKey];
    if (typeof value === "string" && value.length > 0) {
      next ??= { ...row };
      // الأصل بيتحفظ جنب النسخة الداخلية: لو نسخة WebP مش موجودة في البَكِت
      // (زي formless_artifact اللي كانت صورتها بتطلع فاضية عند المختبر)،
      // الكومبوننت بيجرّب الأصل قبل ما يستسلم.
      const original = row[key];
      if (typeof original === "string" && original.length > 0 && original !== value) {
        next[`${key}_fallback`] = original;
      }
      next[key] = value;
    }
  }
  return (next ?? row) as T;
}
