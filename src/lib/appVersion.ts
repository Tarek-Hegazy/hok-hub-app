// src/lib/appVersion.ts
//
// مصدر رقم الإصدار هو النسخة المثبتة نفسها (الرقم الـnative اللي جوه الـAPK)،
// مش أي رقم في الجافاسكريبت. السبب: تحديث الأوتا بيغيّر الـJS بس ومش بيغيّر
// النسخة المثبتة، فلو قرينا الرقم من الـJS، أوتا واحدة تقدر تسجّل رقم نسخة
// لسه مش على جوجل بلاي وتقفل التطبيق على كل الناس.

import * as Application from "expo-application";
import Constants from "expo-constants";

const nativeVersion = (): string | null => {
  const value = Application.nativeApplicationVersion;
  return typeof value === "string" && value.trim() ? value.trim() : null;
};

/** إصدار النسخة المثبتة. على الويب (معاينة بس) بنرجع لرقم app.json. */
export const APP_VERSION: string = nativeVersion() ?? Constants.expoConfig?.version ?? "0.0.0";

/** هل الرقم جاي من نسخة مثبتة حقيقية (مش من الـJS)؟ */
export const HAS_NATIVE_VERSION = nativeVersion() !== null;

const parse = (value: string): number[] =>
  String(value ?? "")
    .trim()
    .replace(/^v/i, "")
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
