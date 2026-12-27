// src/services/accountTypeStyles.ts
//
// ألوان أسماء المستخدمين حسب نوع الحساب: بتتقرأ من جدول account_type_styles
// مرة واحدة عند الإقلاع، وتتحفظ في الكاش، والدالة اللي كل الشاشات بتنادي عليها
// (getAccountTypeNameColors) بتقرأ من الخريطة دي. لو الجدول مش موجود أو القراءة
// فشلت، بترجع القيم المتفق عليها في الكود والتطبيق بيكمل عادي.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabaseClient";
import { probeDatasetVersion } from "../lib/datasetVersion";

export type AccountTypeStyleKey =
  "USER" | "ADMIN" | "MODERATOR" | "STREAMER" | "CONTENT_CREATOR" | "SHOP_OWNER";

interface StylePair {
  light: string[];
  dark: string[];
  badgeBg?: string;
  badgeFg?: string;
  label?: string;
}

const CACHE_KEY = "hokhub-account-type-styles-v1";

/** القيم المتفق عليها لو السيرفر مش متاح. */
export const ACCOUNT_TYPE_STYLE_FALLBACK: Record<AccountTypeStyleKey, StylePair> = {
  USER: { light: ["#1A2230"], dark: ["#FFFFFF"] },
  ADMIN: { light: ["#B42332"], dark: ["#E0564C"] },
  MODERATOR: { light: ["#1B6CA8"], dark: ["#4EA8DE"] },
  STREAMER: { light: ["#6D28D9"], dark: ["#B57BFF"] },
  CONTENT_CREATOR: { light: ["#116B33"], dark: ["#4ADE80"] },
  SHOP_OWNER: { light: ["#0F766E"], dark: ["#2DD4BF"] },
};

const HEX = /^#([\da-f]{3}|[\da-f]{6})$/i;
const isHex = (value: unknown): value is string =>
  typeof value === "string" && HEX.test(value.trim());

let styles: Record<string, StylePair> = { ...ACCOUNT_TYPE_STYLE_FALLBACK };

/**
 * المفاتيح اللي جالها صف حقيقي من الجدول. الفرق مهم: لو النوع مالوش صف،
 * الشاشات بترجع للنص العادي بدل ما تفترض لون.
 */
const serverKeys = new Set<string>();

const listeners = new Set<() => void>();

/** بتتنادى لما الألوان تتحدث من الكاش أو السيرفر، عشان الشاشات ترسم تاني. */
export const subscribeAccountTypeStyles = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const notify = () => {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // مستمع واقع مايوقفش الباقي
    }
  });
};

// النوع الوحيد لصاحب المتجر هو SHOP_OWNER. أي صف قديم مكتوب STORE_OWNER
// بيتقرأ كأنه SHOP_OWNER بدل ما يضيع لونه.
const normalizeKey = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/^STORE_OWNER$/, "SHOP_OWNER");

/**
 * الأعمدة الفعلية: name_color_dark / name_color_light.
 * القراءة المتسامحة (light_start/light_end ... إلخ) طبقة احتياطية بس.
 */
const readColors = (row: Record<string, unknown>, mode: "light" | "dark"): string[] => {
  const primary = row[`name_color_${mode}`];
  if (isHex(primary)) return [primary.trim()];
  const start = row[`${mode}_start`] ?? row[`${mode}_color`] ?? row[`color_${mode}`] ?? row[mode];
  const end = row[`${mode}_end`] ?? row[`${mode}_color_end`] ?? row[`color_${mode}_end`];
  const first = isHex(start) ? start.trim() : null;
  const second = isHex(end) ? end.trim() : null;
  if (first && second) return [first, second];
  if (first) return [first];
  return [];
};

const mergeRows = (rows: Record<string, unknown>[]) => {
  const next: Record<string, StylePair> = { ...ACCOUNT_TYPE_STYLE_FALLBACK };
  rows.forEach((row) => {
    const key = normalizeKey(row?.account_type ?? row?.type ?? row?.role);
    if (!key) return;
    serverKeys.add(key);
    const light = readColors(row, "light");
    const dark = readColors(row, "dark");
    const base = next[key] ?? ACCOUNT_TYPE_STYLE_FALLBACK[key as AccountTypeStyleKey];
    next[key] = {
      light: light.length ? light : (base?.light ?? ACCOUNT_TYPE_STYLE_FALLBACK.USER.light),
      dark: dark.length ? dark : (base?.dark ?? ACCOUNT_TYPE_STYLE_FALLBACK.USER.dark),
      badgeBg: isHex(row?.badge_bg) ? row.badge_bg.trim() : base?.badgeBg,
      badgeFg: isHex(row?.badge_fg) ? row.badge_fg.trim() : base?.badgeFg,
      label:
        typeof row?.label_ar === "string" && row.label_ar.trim()
          ? row.label_ar.trim()
          : base?.label,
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
    if (Array.isArray(parsed)) {
      styles = mergeRows(parsed);
      notify();
    }
  } catch {
    // كاش تالف: بنكمل بالـ fallback
  }
};

const VERSION_KEY = "hok-cache:account-type-styles-version";

export const refreshAccountTypeStyles = async () => {
  try {
    // بالإصدار: الجدول بيتغيّر نادرًا (ألوان أنواع الحسابات)، فالسؤال عن
    // نسخته مجاني (من النسخة الموحّدة) والتنزيل بيحصل لما يتغيّر بس.
    const probe = await probeDatasetVersion("account_type_styles");
    const known = await AsyncStorage.getItem(VERSION_KEY).catch(() => null);
    if (probe && known === probe.version) return;
    const { data, error } = await supabase.from("account_type_styles").select("*");
    if (error || !Array.isArray(data) || !data.length) return;
    styles = mergeRows(data);
    notify();
    void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data)).catch(() => {});
    if (probe) void AsyncStorage.setItem(VERSION_KEY, probe.version).catch(() => {});
  } catch {
    // الجدول مش موجود بعد أو الشبكة وقعت: القيم الحالية تفضل شغالة
  }
};

/** بتتنادى مرة واحدة عند الإقلاع. */
export const initAccountTypeStyles = async () => {
  await hydrateAccountTypeStyles();
  void refreshAccountTypeStyles();
};

/** فيه صف حقيقي في الجدول للنوع ده؟ */
export const hasAccountTypeRow = (accountType: string): boolean =>
  serverKeys.has(normalizeKey(accountType));

/**
 * لون نص الاسم من الجدول للنوع ده في الوضع الحالي، أو null لو النوع مالوش صف.
 * الشاشات بتستخدم النص العادي (foreground) في حالة الـ null.
 */
export const getAccountTypeTextColor = (accountType: string, darkMode: boolean): string | null => {
  const key = normalizeKey(accountType);
  if (!serverKeys.has(key)) return null;
  const colors = darkMode ? styles[key]?.dark : styles[key]?.light;
  return colors?.length ? colors[0] : null;
};

/** خلفية ونص بادج نوع الحساب لو الجدول فيه قيم، وإلا null (الثيم هو الافتراضي). */
export const getAccountTypeBadgeColors = (
  accountType: string,
): { bg: string; fg: string } | null => {
  const pair = styles[normalizeKey(accountType)];
  if (!pair?.badgeBg || !pair?.badgeFg) return null;
  return { bg: pair.badgeBg, fg: pair.badgeFg };
};

/** الاسم العربي للنوع من الجدول لو موجود. */
export const getAccountTypeLabelFromStyles = (accountType: string): string | null =>
  styles[normalizeKey(accountType)]?.label ?? null;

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
