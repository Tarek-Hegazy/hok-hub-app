// src/services/permissions.ts
//
// مصدر الصلاحيات في التطبيق: جدول permissions_catalog (كل مفتاح ووصفه)،
// جدول account_type_permissions (مين عنده إيه)، ودالة has_permission على السيرفر.
// أي شاشة عايزة تسأل «ده مسموح؟» بتستخدم resolvePermission أو الهوك
// useHasPermission، مش بتقرأ الجداول بنفسها.

import { supabase } from "../lib/supabaseClient";

export interface PermissionRow {
  key: string;
  label_ar: string;
  description_ar: string | null;
  category: string;
  sort_order: number;
}

/** أنواع الحسابات اللي بتظهر في شاشة الصلاحيات، بنفس ترتيب الشيبس. */
export const PERMISSION_ACCOUNT_TYPES: { value: string; label: string }[] = [
  { value: "USER", label: "لاعب / عضو" },
  { value: "MODERATOR", label: "مشرف" },
  { value: "STREAMER", label: "ستريمر" },
  { value: "CONTENT_CREATOR", label: "صانع محتوى" },
  { value: "SHOP_OWNER", label: "صاحب متجر" },
  { value: "ADMIN", label: "إدارة" },
];

export interface AccountTypeOption {
  value: string;
  label: string;
  labelEn: string | null;
}

/**
 * أنواع الحسابات من السيرفر (account_type_styles): العربي والإنجليزي والترتيب
 * كله من الداتابيز، فأي نوع جديد بيتضاف من الشاشة بيظهر هنا على طول.
 * القايمة اللي فوق احتياطي بس لو القراءة فشلت.
 */
export async function fetchAccountTypes(): Promise<AccountTypeOption[]> {
  const fallback = PERMISSION_ACCOUNT_TYPES.map((option) => ({ ...option, labelEn: null }));
  try {
    const { data, error } = await supabase
      .from("account_type_styles")
      .select("account_type,label_ar,label_en,sort_order")
      .order("sort_order", { ascending: true });
    if (error) throw error;
    const seen = new Set<string>();
    const rows: AccountTypeOption[] = [];
    for (const row of (data ?? []) as {
      account_type: string;
      label_ar: string | null;
      label_en: string | null;
    }[]) {
      const value = String(row.account_type ?? "")
        .trim()
        .toUpperCase();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      rows.push({ value, label: row.label_ar?.trim() || value, labelEn: row.label_en ?? null });
    }
    return rows.length ? rows : fallback;
  } catch {
    return fallback;
  }
}

/** إنشاء نوع حساب جديد: الإنجليزي بيتحوّل لمفتاح، والعربي بيظهر كبادج جنب الاسم. */
export async function createAccountType(input: {
  labelAr: string;
  labelEn: string;
}): Promise<string> {
  const labelAr = input.labelAr.trim();
  const labelEn = input.labelEn.trim();
  if (!labelAr || !labelEn) throw new Error("اكتب الاسم بالعربي والإنجليزي");
  const key = labelEn
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!/^[A-Z][A-Z0-9_]{1,29}$/.test(key)) {
    throw new Error("يجب أن يبدأ الاسم الإنجليزي بحرف، وأن يحتوي على حروف وأرقام ومسافات فقط");
  }
  const { data, error } = await supabase.rpc("admin_create_account_type", {
    p_key: key,
    p_label_ar: labelAr,
    p_label_en: labelEn,
  });
  if (error) throw error;
  clearPermissionCache();
  return String(data ?? key);
}

const CATEGORY_LABELS: Record<string, string> = {
  ui: "التحكم في الواجهة",
  content: "المحتوى",
  community: "الكوميونيتي",
  admin: "الإدارة",
  team: "الفرق",
  shop: "المتجر",
};

export const permissionCategoryLabel = (category: string): string =>
  CATEGORY_LABELS[category] ?? category;

export async function fetchPermissionsCatalog(): Promise<PermissionRow[]> {
  const { data, error } = await supabase
    .from("permissions_catalog")
    .select("key,label_ar,description_ar,category,sort_order")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as PermissionRow[];
}

export async function fetchAccountTypePermissions(
  accountType: string,
): Promise<Record<string, boolean>> {
  const { data, error } = await supabase
    .from("account_type_permissions")
    .select("permission_key,enabled")
    .eq("account_type", accountType);
  if (error) throw error;
  const map: Record<string, boolean> = {};
  for (const row of (data ?? []) as { permission_key: string; enabled: boolean }[]) {
    map[row.permission_key] = row.enabled === true;
  }
  return map;
}

export async function setAccountTypePermission(
  accountType: string,
  permissionKey: string,
  enabled: boolean,
): Promise<void> {
  const { error } = await supabase.from("account_type_permissions").upsert(
    {
      account_type: accountType,
      permission_key: permissionKey,
      enabled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "account_type,permission_key" },
  );
  if (error) throw error;
  clearPermissionCache();
}

/** منح الصلاحية لمستخدم بعينه فوق قيمة نوع حسابه. */
export interface ProfilePermissionGrant {
  profile_id: string;
  permission_key: string;
  enabled: boolean;
}

export async function fetchProfilePermissionGrants(
  profileId: string,
): Promise<Record<string, boolean>> {
  const { data, error } = await supabase
    .from("profile_permission_grants")
    .select("permission_key,enabled")
    .eq("profile_id", profileId);
  // لو الجدول لسه مش موجود، التطبيق بيكمل بقيمة نوع الحساب.
  if (error) return {};
  const map: Record<string, boolean> = {};
  for (const row of (data ?? []) as { permission_key: string; enabled: boolean }[]) {
    map[row.permission_key] = row.enabled === true;
  }
  return map;
}

/** منح المفتاح لمستخدم بعينه، أو سحب المنح (enabled = false بيمسح الصف). */
export async function setProfilePermissionGrant(
  profileId: string,
  permissionKey: string,
  enabled: boolean,
): Promise<void> {
  if (!enabled) {
    const { error } = await supabase
      .from("profile_permission_grants")
      .delete()
      .eq("profile_id", profileId)
      .eq("permission_key", permissionKey);
    if (error) throw error;
    clearPermissionCache();
    return;
  }
  const { data } = await supabase.auth.getSession();
  const { error } = await supabase.from("profile_permission_grants").upsert(
    {
      profile_id: profileId,
      permission_key: permissionKey,
      enabled: true,
      granted_by: data?.session?.user?.id ?? null,
      granted_at: new Date().toISOString(),
    },
    { onConflict: "profile_id,permission_key" },
  );
  if (error) throw error;
  clearPermissionCache();
}

const cache = new Map<string, boolean>();
const inflight = new Map<string, Promise<boolean>>();

/**
 * هل نوع الحساب ده عنده الصلاحية دي؟
 * الأدمن دايمًا true. غير كده بنسأل دالة has_permission على السيرفر، ولو الدالة
 * لسه مش موجودة (قبل ما الداتا تتظبط) بنقرأ الجدول مباشرة، ولو ده كمان مش متاح
 * بنرجع false — الافتراضي دايمًا مقفول.
 */
export async function resolvePermission(
  accountType: string | null | undefined,
  key: string,
): Promise<boolean> {
  const type = String(accountType ?? "USER")
    .trim()
    .toUpperCase();
  if (type === "ADMIN") return true;
  const cacheKey = `${type}|${key}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;
  const pending = inflight.get(cacheKey);
  if (pending) return pending;

  const run = (async () => {
    // effective_permission بتغطي المنح الفردية فوق نوع الحساب. لو الدالة لسه
    // مش موجودة بنكمّل على has_permission وبعده الجدول.
    const effective = await supabase.rpc("effective_permission", { p_key: key } as never);
    if (!effective.error) return effective.data === true;
    for (const args of [{ key }, { p_key: key }, { permission_key: key }]) {
      const { data, error } = await supabase.rpc("has_permission", args as never);
      if (!error) return data === true;
    }
    const { data, error } = await supabase
      .from("account_type_permissions")
      .select("enabled")
      .eq("account_type", type)
      .eq("permission_key", key)
      .maybeSingle();
    if (error) return false;
    return (data as { enabled?: boolean } | null)?.enabled === true;
  })()
    .then((value) => {
      cache.set(cacheKey, value);
      inflight.delete(cacheKey);
      return value;
    })
    .catch(() => {
      inflight.delete(cacheKey);
      return false;
    });

  inflight.set(cacheKey, run);
  return run;
}

export function clearPermissionCache(): void {
  cache.clear();
  inflight.clear();
}

// ---------------------------------------------------------------------------
// كاش كتالوج الصلاحيات + فحص وجود المفتاح
//
// شاشة الأدمن بتحجب كل قسم بمفتاحه. لو المفتاح مش موجود في الكتالوج أصلاً
// (اسمه اتغير أو لسه ما اتضافش)، الحجب بيقع والقسم بيفضل ظاهر — أحسن من إن
// قسم يختفي من كل الحسابات بسبب مفتاح غلط.
// ---------------------------------------------------------------------------

let catalogCache: Promise<PermissionRow[]> | null = null;

export function fetchPermissionsCatalogCached(): Promise<PermissionRow[]> {
  if (!catalogCache) {
    catalogCache = fetchPermissionsCatalog().catch((error) => {
      catalogCache = null;
      throw error;
    });
  }
  return catalogCache;
}

export async function permissionKeyExists(key: string): Promise<boolean> {
  try {
    const rows = await fetchPermissionsCatalogCached();
    return rows.some((row) => row.key === key);
  } catch {
    return false;
  }
}

export function clearPermissionCatalogCache(): void {
  catalogCache = null;
}

/**
 * زي permissionKeyExists بس بتفرّق بين «المفتاح مش موجود» و«الكتالوج نفسه
 * مااتحمّلش»: null = مش عارفين (تحميل الكتالوج فشل)، true/false = اتحمّل
 * وعرفنا الإجابة.
 */
export async function permissionKeyLookup(key: string): Promise<boolean | null> {
  try {
    const rows = await fetchPermissionsCatalogCached();
    return rows.some((row) => row.key === key);
  } catch {
    return null;
  }
}
