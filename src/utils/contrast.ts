// src/utils/contrast.ts
//
// حسابات التباين (WCAG) وأدوات التحقق من قيم hex. بتستخدمها شاشة التعديلات
// عشان تنبّه الأدمن لو اللون اللي اختاره هيبان ضعيف على خلفية الثيم.

export const HEX_PATTERN = /^#([\da-f]{3}|[\da-f]{6})$/i;

export const isValidHex = (value: string): boolean => HEX_PATTERN.test(String(value ?? "").trim());

/** بيرجع #RRGGBB بحروف كبيرة، أو null لو القيمة مش hex صحيح. */
export const normalizeHex = (value: string): string | null => {
  const trimmed = String(value ?? "").trim();
  if (!HEX_PATTERN.test(trimmed)) return null;
  let body = trimmed.slice(1);
  if (body.length === 3)
    body = body
      .split("")
      .map((char) => char + char)
      .join("");
  return `#${body.toUpperCase()}`;
};

const channelToLinear = (channel: number): number => {
  const scaled = channel / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4);
};

export const relativeLuminance = (hex: string): number | null => {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
};

/** نسبة التباين بين لونين (1 إلى 21)، أو null لو أي لون مش hex صحيح. */
export const contrastRatio = (foreground: string, background: string): number | null => {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  if (a === null || b === null) return null;
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
};

/** أقل نسبة مقبولة لنص عادي حسب WCAG AA. */
export const MIN_READABLE_CONTRAST = 4.5;
