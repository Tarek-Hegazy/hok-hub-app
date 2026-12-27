// src/lib/seasonal.ts
//
// المعدات الموسمية: صف في جدول equipment عليه مفتاح موسم وتاريخ انتهاء،
// والتطبيق هو اللي بيقرر الظهور من البيانات نفسها — مفيش خطوة يدوية لكل معدة.
//
// الصف الموسمي بيختفي في حالتين:
//  1. تاريخ انتهاء الموسم (season_ends_at) عدّى.
//  2. الموسم النشط في app_settings.active_season بقى موسم تاني — يعني أول ما
//     موسم 18 يبدأ، كل صفوف موسم 17 تختفي من غير ما حد يلمس صف صف.
//
// لو مفيش تاريخ ولا موسم نشط معروف، المعدة بتفضل ظاهرة: إخفاء معدة شغالة في
// اللعبة بالغلط أسوأ من سيبها يوم زيادة.

import { formatDate } from "./format";
import { fetchAllAppSettings } from "../services/appSettings";

export const SEASONAL_TAG = "موسمي";

/** نسخة المعدة حسب فئة البطل — بتتخزن جوه الصف الواحد في season_variants. */
export interface SeasonVariant {
  role: string;
  role_ar: string;
  attributes: { name: { ar?: string; en?: string } | null; value: string | number }[];
  recipe: { item_id: string; quantity: number }[];
  ultimate_ar: string;
  ultimate_en: string;
}

export interface SeasonalFields {
  /** مفتاح الموسم زي "S17" — فاضي يعني معدة عادية. */
  season_key?: string | null;
  season_name_ar?: string | null;
  season_name_en?: string | null;
  /** تاريخ انتهاء الموسم. فاضي = مش منشور رسميًا. */
  season_ends_at?: string | null;
  /** عيلة المعدة: النسخ الستة بتتجمّع بنفس القيمة. */
  item_family?: string | null;
  /** نسخة العيلة: tank / fighter / assassin / mage / marksman / mage_support. */
  variant_role?: string | null;
  /** النسخ الستة جوه الصف الواحد (معدة واحدة، شرح لكل فئة). */
  season_variants?: SeasonVariant[] | null;
  /** true = تاريخ الانتهاء تقديري، مش منشور رسميًا. */
  season_ends_provisional?: boolean | null;
}

export function isSeasonal(item: SeasonalFields | null | undefined): boolean {
  return Boolean(item?.season_key);
}

/** الصف الموسمي ظاهر ولا لأ — الحساب كله في مكان واحد. */
export function isSeasonExpired(
  item: SeasonalFields | null | undefined,
  activeSeason: string | null,
  now: number = Date.now(),
): boolean {
  if (!isSeasonal(item)) return false;
  const endsAt = item?.season_ends_at ? Date.parse(item.season_ends_at) : NaN;
  if (!Number.isNaN(endsAt) && endsAt <= now) return true;
  if (activeSeason && item?.season_key && item.season_key !== activeSeason) return true;
  return false;
}

/** "S17" → "موسم 17" (أرقام لاتينية زي باقي التطبيق). */
export function seasonShortAr(item: SeasonalFields | null | undefined): string {
  const key = (item?.season_key ?? "").trim();
  if (!key) return "";
  const number = key.replace(/^[Ss]/, "");
  return /^\d+$/.test(number) ? `موسم ${number}` : key;
}

/** الاسم الكامل: "موسم 17 — بلا قيود". */
export function seasonNameAr(item: SeasonalFields | null | undefined): string {
  const full = (item?.season_name_ar ?? "").trim();
  return full || seasonShortAr(item);
}

/** "متاح لحد نهاية موسم 17" أو "متاح لحد 11 فبراير 2027" لو التاريخ معروف. */
export function seasonExpiryLabel(item: SeasonalFields | null | undefined): string {
  const endsAt = item?.season_ends_at ? Date.parse(item.season_ends_at) : NaN;
  if (!Number.isNaN(endsAt)) {
    const date = formatDate(item?.season_ends_at);
    // التاريخ التقديري بيقول إنه تقديري — مانعرضوش كأنه رسمي.
    return item?.season_ends_provisional
      ? `متاح لحد ${date} (تقديري — مش رسمي)`
      : `متاح لحد ${date}`;
  }
  const season = seasonShortAr(item);
  return season ? `متاح لحد نهاية ${season}` : "متاح لحد نهاية الموسم";
}

export const VARIANT_ROLE_ORDER = [
  "tank",
  "fighter",
  "assassin",
  "mage",
  "marksman",
  "mage_support",
] as const;

const VARIANT_ROLE_LABELS: Record<string, string> = {
  tank: "مدافع / دعم",
  fighter: "مقاتل",
  assassin: "قاتل",
  mage: "ساحر",
  marksman: "قناص",
  mage_support: "دعم ساحر",
};

export function variantRoleLabel(role: string | null | undefined): string {
  if (!role) return "";
  return VARIANT_ROLE_LABELS[role] ?? role;
}

/** الموسم النشط على السيرفر — مفتاح واحد بيتغيّر مع كل موسم. */
export async function fetchActiveSeason(): Promise<string | null> {
  try {
    // من كاش الإعدادات بالإصدار: مفيش طلب لكل فتحة، والقيمة بتتحدّث لما
    // جدول app_settings يتغيّر بس.
    const rows = await fetchAllAppSettings();
    const row = rows.find((entry) => entry.key === "active_season");
    const value = typeof row?.value === "string" ? row.value.trim() : "";
    return value || null;
  } catch {
    return null;
  }
}
