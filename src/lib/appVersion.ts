// src/lib/appVersion.ts
//
// مصدر واحد لرقم الإصدار: app.json نفسه. أي شاشة أو فحص تحديث بيقرا من هنا،
// فمفيش رقم إصدار مكتوب في الكود يقدر يتناقض مع اللي بيتبني فعلاً.

import Constants from "expo-constants";

export const APP_VERSION: string = Constants.expoConfig?.version ?? "0.0.0";

const parse = (value: string): number[] =>
  String(value ?? "")
    .trim()
    .replace(/^v/i, "")
    // أي لاحقة إصدار تجريبي (-beta.2) مالهاش دخل بالمقارنة.
    .split(/[-+]/)[0]
    .split(".")
    .map((part) => {
      const digits = part.match(/^\d+/);
      return digits ? parseInt(digits[0], 10) : 0;
    });

/** 1 لو a أحدث من b، -1 لو أقدم، 0 لو متساويين. مقارنة أرقام مش نصوص. */
export function compareVersions(a: string, b: string): number {
  const left = parse(a);
  const right = parse(b);
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const first = left[index] ?? 0;
    const second = right[index] ?? 0;
    if (first !== second) return first > second ? 1 : -1;
  }
  return 0;
}

export const isNewerVersion = (candidate: string, current: string = APP_VERSION): boolean =>
  compareVersions(candidate, current) > 0;
