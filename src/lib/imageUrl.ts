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
      next[key] = value;
    }
  }
  return (next ?? row) as T;
}
