// src/lib/numericInput.ts
//
// مدخلات الأرقام في شاشات الأدمن: بنقبل رقم صحيح بس، في حدود واضحة، وبنرفض
// الحفظ لو المدخل مش رقم صحيح — بدل ما `Number()` تحوّل أي حاجة غلط لـ0 وتتحفظ.

/** المدخل نص رقم صحيح (سالب مسموح في التحقق، والحدود هي اللي تمنعه). */
const INTEGER_TEXT = /^-?\d+$/;

/** بيرجع رقم صحيح داخل [min, max]، أو null لو المدخل مش صالح. */
export function parseIntegerInRange(
  raw: string | number | null | undefined,
  min: number,
  max: number,
): number | null {
  const text = String(raw ?? "").trim();
  if (!INTEGER_TEXT.test(text)) return null;
  const value = Number(text);
  if (!Number.isInteger(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

/** بينضّف اللي المستخدم بيكتبه: أرقام بس (وعلامة سالب في الأول)، بطول أقصى. */
export function sanitizeIntegerText(raw: string, maxLength = 4): string {
  const cleaned = String(raw ?? "").replace(/[^\d-]/g, "");
  const sign = cleaned.startsWith("-") ? "-" : "";
  return sign + cleaned.replace(/-/g, "").slice(0, maxLength);
}
