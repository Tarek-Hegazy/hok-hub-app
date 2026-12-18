// src/utils/formatNumber.ts
//
// تنسيق أرقام موحّد للواجهة العربية: أرقام عربية-هندية (٠١٢…) بنفس تنسيق
// ar-EG، عشان ما يبقاش فيه مكان بيعرض 50.53% ومكان تاني بيعرض ٥٠٫٥٣٪.
//
// الاستخدام:
//   formatNumber(1550)                    → ١٬٥٥٠
//   formatNumber(50.53, { digits: 2 })    → ٥٠٫٥٣
//   formatPercent(0.5053)                 → ٥٠٫٥٣٪
//   formatRatio(3, 5)                     → ٣/٥

interface Options {
  /** عدد الخانات العشرية الثابتة. */
  digits?: number;
}

export function formatNumber(value: number | null | undefined, options: Options = {}): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  const number = Number(value);
  return number.toLocaleString("ar-EG", {
    minimumFractionDigits: options.digits ?? 0,
    maximumFractionDigits: options.digits ?? (Number.isInteger(number) ? 0 : 2),
  });
}

/** قيمة نسبية ٠–١ (أو نسبة جاهزة ٠–١٠٠) → «٥٠٫٥٣٪». */
export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  const number = Number(value);
  const percent = number >= 0 && number <= 1 ? number * 100 : number;
  return `${formatNumber(percent, { digits })}٪`;
}

/** «٣/٥» بأرقام عربية. */
export function formatRatio(part: number | null | undefined, total: number | null | undefined): string {
  return `${formatNumber(part ?? 0)}/${formatNumber(total ?? 0)}`;
}
