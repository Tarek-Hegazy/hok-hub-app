// src/lib/format.ts
//
// تنسيق موحّد للأرقام والتواريخ في التطبيق كله.
//
// قرار طارق (18 ديسمبر): كل الأرقام بالشكل اللاتيني (150، 50.53%، 2026-12-31).
// عشان الشكل يبقى واحد في كل مكان، أي رقم أو تاريخ بيتعرض لازم يعدي من هنا،
// ومفيش `toLocaleString("ar-EG")` مباشر في أي شاشة تاني.
//
// اللوكيل: بننسّق بـ"ar-EG" (عشان أسماء الشهور والفواصل تفضل عربية ومناسبة
// للواجهة) وبعدين بنحوّل الأرقام للاتينية. التحويل بنفسنا مش بـ"ar-EG-u-nu-latn"
// لأن دعم امتدادات الـUnicode في Intl مش مضمون على كل محرك، والطريقة دي
// نتيجتها واحدة على الويب وعلى الموبايل.

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const ARABIC_DECIMAL = "\u066B"; // ٫
const ARABIC_GROUP = "\u066C"; // ٬

/** بيحوّل أي أرقام عربية-هندية في النص لأرقام لاتينية (والفواصل معاها). */
export function toLatinDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(new RegExp(ARABIC_DECIMAL, "g"), ".")
    .replace(new RegExp(ARABIC_GROUP, "g"), ",");
}

interface NumberOptions {
  /** عدد الخانات العشرية الثابتة. */
  digits?: number;
}

/** 1550 → "1,550" · 50.53 → "50.53" */
export function formatNumber(
  value: number | null | undefined,
  options: NumberOptions = {},
): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  const number = Number(value);
  const text = number.toLocaleString("ar-EG", {
    minimumFractionDigits: options.digits ?? 0,
    maximumFractionDigits: options.digits ?? (Number.isInteger(number) ? 0 : 2),
  });
  return toLatinDigits(text);
}

/** قيمة نسبية ٠–١ (أو نسبة جاهزة ٠–١٠٠) → "50.53%" */
export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  const number = Number(value);
  const percent = number >= 0 && number <= 1 ? number * 100 : number;
  return `${formatNumber(percent, { digits })}%`;
}

/** "3/5" */
export function formatRatio(
  part: number | null | undefined,
  total: number | null | undefined,
): string {
  return `${formatNumber(part ?? 0)}/${formatNumber(total ?? 0)}`;
}

function toDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 2026-12-31 → "31 ديسمبر 2026" · مع short → "31 ديسمبر" */
export function formatDate(
  value: string | number | Date | null | undefined,
  options: { short?: boolean } = {},
): string {
  const date = toDate(value);
  if (!date) return "—";
  const text = options.short
    ? date.toLocaleDateString("ar-EG", { day: "numeric", month: "short" })
    : date.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  return toLatinDigits(text);
}

/** "31 ديسمبر 2026، 7:45 م" */
export function formatDateTime(value: string | number | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return "—";
  return toLatinDigits(date.toLocaleString("ar-EG"));
}

/** "7:45 م" */
export function formatTime(value: string | number | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return "—";
  return toLatinDigits(date.toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }));
}
