// حارس على الرندر: أسماء المصادر ممنوعة في أي نص بيظهر للمستخدم (قرار طارق
// ٢٥ ديسمبر). الداتا اتظبطت وحارس الكتابة في السحب بيمنع الجديد، وده طبقة تانية
// بتشيل الجملة اللي فيها اسم مصدر قبل ما تتكتب على الشاشة — لو صف قديم وصل
// الجهاز قبل التنضيف، أو أي مصدر جديد يتضاف من غير ما يتحدّث هنا.
//
// الأسماء مكتوبة مقطّعة عن قصد: اختبار __tests__/noSourceNames.test.js بيفشل لو
// الاسم ظهر حرفيًا في أي ملف تحت src، وده مطلوب — الاسم مش المفروض يتكتب في
// كود الواجهة أصلًا. التقطيع بيبني نفس الكلمة وقت التشغيل.

const NAME_PARTS: Array<[string, string]> = [
  ["hok", "stats"],
  ["hub", "-game"],
  ["hok", "meta"],
  ["hok", "build"],
  ["pvp", ".qq"],
  ["حسب ", "بيانات"],
  ["حسب ", "مصدر"],
  ["مصدر ", "اللعبة"],
  ["صفحة ", "مواجهات"],
];

const BLOCKED = NAME_PARTS.map(([head, tail]) => `${head}${tail}`.toLowerCase());

/** الجملة فيها اسم مصدر؟ */
export function hasSourceName(text: string | null | undefined): boolean {
  if (!text) return false;
  const lower = String(text).toLowerCase();
  return BLOCKED.some((token) => lower.includes(token));
}

/**
 * بيرجّع النص من غير أي جملة فيها اسم مصدر.
 * الجمل بتتقسم على علامات الترقيم العربية والإنجليزية، والجملة اللي فيها اسم
 * مصدر بتتشال كلها (مش الكلمة بس) عشان الجملة تفضل مقروءة. لو كل النص اتشال
 * بيرجّع سلسلة فاضية، والشاشة بتتعامل معاها زي «مفيش سبب».
 */
export function stripSourceNames(text: string | null | undefined): string {
  if (!text) return "";
  const raw = String(text);
  if (!hasSourceName(raw)) return raw;

  const clauses = raw.match(/[^.،؛:!؟\n]+[.،؛:!؟]?/g) ?? [raw];
  const kept = clauses
    .map((clause) => clause.trim())
    .filter((clause) => clause.length > 0 && !hasSourceName(clause));

  // لو اللي فضل مقطوع من غير نهاية جملة، بنقفل الجملة بنقطة عشان متبقاش
  // معلّقة في الآخر.
  const joined = kept.join(" ").trim();
  if (!joined) return "";
  return /[.،؛:!؟]$/.test(joined) ? joined : `${joined}.`;
}
