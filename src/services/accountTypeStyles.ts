// src/services/accountTypeStyles.ts
//
// ألوان أسماء المستخدمين حسب نوع الحساب: بتتقرأ من جدول account_type_styles
// مرة واحدة عند الإقلاع، وتتحفظ في الكاش، والدالة اللي كل الشاشات بتنادي عليها
// (getAccountTypeNameColors) بتقرأ من الخريطة دي. لو الجدول مش موجود أو القراءة
// فشلت، بترجع القيم المتفق عليها في الكود والتطبيق بيكمل عادي.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabaseClient";

export type AccountTypeStyleKey =
  | "USER"
  | "ADMIN"
  | "MODERATOR"
  | "STREAMER"
  | "CONTENT_CREATOR"
  | "STORE_OWNER";

interface StylePair {
  light: string[];
  dark: string[];
}

const CACHE_KEY = "hokhub-account-type-styles-v1";

/** القيم المتفق عليها لو السيرفر مش متاح. */
export const ACCOUNT_TYPE_STYLE_FALLBACK: Record<AccountTypeStyleKey, StylePair> = {
  USER: { light: ["#1A2230"], dark: ["#FFFFFF"] },
  ADMIN: { light: ["#B42332"], dark: ["#E0564C"] },
  MODERATOR: { light: ["#1B6CA8"], dark: ["#4EA8DE"] },
  STREAMER: { light: ["#6D28D9"], dark: ["#B57BFF"] },
  CONTENT_CREATOR: { light: ["#15803D"], dark: ["#4ADE80"] },
  STORE_OWNER: { light: ["#A66A00"], dark: ["#F5B33C"] },
};

const HEX = /^#([\da-f]{3}|[\da-f]{6})$/i;
const isHex = (value: unknown): value is string =>
  typeof value === "string" && HEX.test(value.trim());

let styles: Record<string, StylePair> = { ...ACCOUNT_TYPE_STYLE_FALLBACK };

const normalizeKey = (value: unknown) =>
  String(value ?? "").trim().toUpperCase().replace(/^SHOP_OWNER$/, "STORE_OWNER");

/** الصف ممكن يجي بأسماء أعمدة مختلفة، فبنقرأ أول عمود موجود وصالح. */
const readColors = (row: Record<string, any>, mode: "light" | "dark"): string[] => {
  const start = row[`${mode}_start`] ?? row[`${mode}_color`] ?? row[`color_${mode}`] ?? row[mode];
  const end = row[`${mode}_end`] ?? row[`${mode}_color_end`] ?? row[`color_${mode}_end`];
  const first = isHex(start) ? start.trim() : null;
  const second = isHex(end) ? end.trim() : null;
  if (first && second) return [first, second];
  if (first) return [first];
  return [];
};

const mergeRows = (rows: any[]) => {
  const next: Record<string, StylePair> = { ...ACCOUNT_TYPE_STYLE_FALLBACK };
  rows.forEach((row) => {
    const key = normalizeKey(row?.account_type ?? row?.type ?? row?.role);
    if (!key) return;
    const light = readColors(row, "light");
    const dark = readColors(row, "dark");
    const base = next[key] ?? ACCOUNT_TYPE_STYLE_FALLBACK[key as AccountTypeStyleKey];
    next[key] = {
      light: light.length ? light : base?.light ?? ACCOUNT_TYPE_STYLE_FALLBACK.USER.light,
      dark: dark.length ? dark : base?.dark ?? ACCOUNT_TYPE_STYLE_FALLBACK.USER.dark,
    };
  });
  return next;
};

/** كاش محلي: الألوان بتظهر من أول فريم قبل ما السيرفر يرد. */
export const hydrateAccountTypeStyles = async () => {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) styles = mergeRows(parsed);
  } catch {
    // كاش تالف: بنكمل بالـ fallback
  }
};

export const refreshAccountTypeStyles = async () => {
  try {
    const { data, error } = await supabase.from("account_type_styles").select("*");
    if (error || !Array.isArray(data) || !data.length) return;
    styles = mergeRows(data);
    void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data)).catch(() => {});
  } catch {
    // الجدول مش موجود بعد أو الشبكة وقعت: القيم الحالية تفضل شغالة
  }
};

/** بتتنادى مرة واحدة عند الإقلاع. */
export const initAccountTypeStyles = async () => {
  await hydrateAccountTypeStyles();
  void refreshAccountTypeStyles();
};

export const getAccountTypeNameColorsFromStyles = (
  accountType: string,
  darkMode: boolean,
): string[] | null => {
  const key = normalizeKey(accountType);
  const pair = styles[key] ?? ACCOUNT_TYPE_STYLE_FALLBACK[key as AccountTypeStyleKey];
  if (!pair) return null;
  const colors = darkMode ? pair.dark : pair.light;
  return colors?.length ? colors : null;
};
