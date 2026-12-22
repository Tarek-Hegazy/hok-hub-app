// src/lib/datasetVersion.ts
//
// إصدار لكل داتاسة بدل ما ننزّلها كل مرة: بنسأل السيرفر سؤال صغير (عدد الصفوف
// + آخر updated_at)، ولو البصمة دي نفس اللي على الجهاز مابننزّلش حاجة. لو
// مختلفة، بننزّل النسخة الجديدة كاملة وبنستبدل القديمة — استبدال مش دمج —
// فاللي اتحذف من السيرفر بيختفي من الجهاز، ومفيش نسخة قديمة بتفضل معروضة بعد
// ما الأحدث وصل.
//
// حالة قاعدة البيانات (اتأكدت من `supabase/schema/0008_triggers.sql`، وهو
// تصدير حقيقي لتعريفات pg_get_triggerdef من القاعدة، ومن بيانات حقيقية):
// - فيه trigger بيحدّث updated_at على UPDATE في: equipment · spells · talents ·
//   emblems · heroes · sections · carousel_items. يعني أي تعديل
//   من لوحة Supabase على الجداول دي بيحرّك البصمة، والتغيير بيوصل.
// - مفيش trigger على: hok_feed · hok_ranks · redeem_codes · home_sections ·
//   hero_content_overrides، وapp_promotions مفيهمش عمود updated_at أصلًا.
//   الجداول دي بتتنزّل كل مرة وتتستبدل (fingerprint: "none")
//   عشان أي تغيير يوصل حتى من غير trigger.
//
// الكاش المحلي بيبقى مغلّف بصيغة { v, rows }: الإصدار جنب الداتا نفسها، عشان
// أي قراءة تعرف النسخة اللي معاها وتقارنها بالسيرفر. الصيغة القديمة (قايمة من
// غير بصمة) بتتحوّل في مكانها لـ{ v: null, rows } — نفس المفتاح، فمفيش نسخة
// يتيمة بتفضل على الجهاز.

import { supabase } from "./supabaseClient";
import { readCache, saveCache } from "./offlineCache";
import { withWebpImages } from "./imageUrl";

export interface DatasetVersion {
  /** بصمة الإصدار: "<عدد الصفوف>:<آخر updated_at>" */
  version: string;
  /** عدد الصفوف على السيرفر (بالفلتر نفسه اللي بنقرا بيه)، أو -1 لو مش معروف. */
  count: number;
  latest: string | null;
}

/**
 * بصمة إصدار داتاسة من غير ما ننزّل الداتا: طلب واحد بيرجّع صف واحد + عدّاد.
 * بترجع null لو الطلب فشل (أوفلاين مثلًا) — يعني «مش عارفين»، مش «مفيش تغيير».
 */
export type DatasetFilter = { column: string; value: string | number | boolean };

function applyFilters<T extends { eq: (column: string, value: never) => T }>(
  query: T,
  filters: DatasetFilter[] | undefined,
  visibleOnly: boolean | undefined,
): T {
  let next = query;
  if (visibleOnly) next = next.eq("is_visible", true as never);
  for (const filter of filters ?? []) {
    next = next.eq(filter.column, filter.value as never);
  }
  return next;
}

export async function probeDatasetVersion(
  table: string,
  options: { visibleOnly?: boolean; filters?: DatasetFilter[] } = {},
): Promise<DatasetVersion | null> {
  // لازم نختار updated_at نفسه: select("id") بيرجّع الصف من غير العمود،
  // والبصمة تبقى العدّاد لوحده — يعني تعديل صف موجود مايتحسّش.
  let query = supabase
    .from(table)
    .select("updated_at", { count: "exact" })
    .order("updated_at", { ascending: false })
    .limit(1);
  query = applyFilters(query, options.filters, options.visibleOnly);
  const { data, error, count } = await query;
  if (error) return null;
  const latestRaw = (data?.[0] as unknown as Record<string, unknown> | undefined)?.updated_at;
  const latest = latestRaw == null ? null : String(latestRaw);
  const total = typeof count === "number" ? count : null;
  if (total === null && latest === null) return null;
  return { version: `${total ?? "?"}:${latest ?? "none"}`, count: total ?? -1, latest };
}

/**
 * بصمة مركّبة من أكتر من جدول: بعض الشاشات بتقرا من جدولين (زي الأبطال +
 * تعديلات النصوص)، فأي تغيير في أي واحد منهم لازم يحرّك الإصدار.
 */
export async function probeCompositeVersion(
  tables: { table: string; visibleOnly?: boolean; filters?: DatasetFilter[] }[],
): Promise<string | null> {
  const parts = await Promise.all(
    tables.map(async ({ table, visibleOnly, filters }) => {
      const probe = await probeDatasetVersion(table, { visibleOnly, filters });
      return probe ? probe.version : null;
    }),
  );
  if (parts.some((part) => part === null)) return null;
  return parts.join("|");
}

export interface VersionedLoad<T> {
  /** الصفوف الجديدة، أو [] لما تكون unchanged. */
  rows: T[];
  version: string | null;
  /** true = البصمة مطابقة للي على الجهاز، مفيش تنزيل ومفيش تغيير. */
  unchanged: boolean;
}

/**
 * بتحمّل داتاسة بإصدار: بتسأل عن البصمة الأول، وبتنزّل بس لو اتغيّرت (أو لو
 * مفيش نسخة محلية أصلًا). بترمي لو التنزيل فشل، عشان الشاشة تفضل على اللي
 * معاها بدل ما تتمسح.
 */
export async function loadVersionedDataset<T>(options: {
  table: string;
  /** جداول إضافية بتدخل في بصمة الإصدار (زي جدول تعديلات النصوص). */
  versionTables?: { table: string; visibleOnly?: boolean; filters?: DatasetFilter[] }[];
  select: string;
  knownVersion: string | null;
  knownRows: number;
  /**
   * "updated_at" (الافتراضي): بصمة = عدد الصفوف + آخر updated_at — بتحتاج
   * trigger بيحدّث updated_at على كل UPDATE (موجود على المعدات/التعويذات/
   * الأركانا/الشعارات/الأبطال/الشرائح/عروض الشحن).
   * "none": مفيش بصمة موثوقة (الجدول مفيهوش updated_at أو مفيهوش trigger)،
   * فبننزّل كل مرة ونستبدل — الجداول دي صغيرة وأحدث نسخة أهم من توفير طلب.
   */
  fingerprint?: "updated_at" | "none";
  visibleOnly?: boolean;
  filters?: DatasetFilter[];
  order?: { column: string; ascending?: boolean };
  normalize?: (rows: Record<string, unknown>[]) => T[];
}): Promise<VersionedLoad<T>> {
  if (options.fingerprint === "none") {
    // مفيش بصمة ولا عدّاد هنا: بننزّل كل مرة ونستبدل، ورد فاضي (200 و[] ) معناه
    // الجدول فاضي فعلًا — مش فشل. قبل كده كان بيترمي «empty payload» وده كان
    // بيفشّل خطوة «الأحداث» في أول تشغيل لما مفيش أحداث مفعّلة (٢٣ ديسمبر).
    const rows = await fetchFullRows<T>(options, 0);
    return { rows, version: null, unchanged: false };
  }
  const probe = options.versionTables?.length
    ? await probeCompositeVersion(options.versionTables).then((version) =>
        version ? { version, count: -1, latest: null } : null,
      )
    : await probeDatasetVersion(options.table, {
        visibleOnly: options.visibleOnly,
        filters: options.filters,
      });
  if (
    probe &&
    options.knownVersion &&
    probe.version === options.knownVersion &&
    options.knownRows > 0
  ) {
    return { rows: [], version: probe.version, unchanged: true };
  }
  const rows = await fetchFullRows<T>(options, probe?.count ?? -1);
  return { rows, version: probe?.version ?? null, unchanged: false };
}

async function fetchFullRows<T>(
  options: {
    table: string;
    select: string;
    visibleOnly?: boolean;
    filters?: DatasetFilter[];
    order?: { column: string; ascending?: boolean };
    normalize?: (rows: Record<string, unknown>[]) => T[];
  },
  knownCount = -1,
): Promise<T[]> {
  let query = supabase.from(options.table).select(options.select);
  query = applyFilters(query, options.filters, options.visibleOnly);
  if (options.order) {
    query = query.order(options.order.column, { ascending: options.order.ascending ?? true });
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const raw = (data ?? []) as unknown as Record<string, unknown>[];
  // رد فاضي من غير ما نعرف إن الجدول فاضي فعلًا = فشل، مش «الداتا اتفرّغت».
  // بنمسح اللي على الجهاز بس لما العدّاد يقول صفر.
  if (!raw.length && knownCount !== 0) throw new Error("empty payload");
  // الصور: اللينك الداخلي (WebP) لو موجود، وإلا الأصلي.
  const rows = raw.map(withWebpImages);
  return options.normalize ? options.normalize(rows) : (rows as unknown as T[]);
}

export interface VersionedCache<T> {
  /** بصمة الإصدار اللي اتخزن معاها الداتا، أو null لو مش معروفة. */
  v: string | null;
  rows: T[];
}

/** بيقرا كاش مغلّف بالإصدار، وبيحوّل الصيغة القديمة في مكانها. */
export async function readVersionedCache<T>(key: string): Promise<VersionedCache<T> | null> {
  const stored = await readCache<VersionedCache<T> | T[]>(key);
  if (!stored) return null;
  if (Array.isArray(stored)) {
    // صيغة قديمة من غير بصمة: بنلفّها في مكانها بنفس المفتاح — مش بنمسحها
    // (أوفلاين أحسن من لا شيء) بس v = null يعني «مش عارفين إصدارها»، فأول
    // سؤال للسيرفر بينزّل النسخة الأحدث.
    const migrated: VersionedCache<T> = { v: null, rows: stored as T[] };
    await saveCache(key, migrated);
    return migrated;
  }
  const envelope = stored as VersionedCache<T>;
  if (!Array.isArray(envelope.rows)) return null;
  return { v: envelope.v ?? null, rows: envelope.rows };
}

export async function saveVersionedCache<T>(
  key: string,
  version: string | null,
  rows: T[],
): Promise<void> {
  await saveCache<VersionedCache<T>>(key, { v: version, rows });
}

/**
 * تحديث كاش مغلّف بالإصدار: بيسأل عن البصمة، ولو مطابقة للكاش مابننزّلش حاجة،
 * وإلا بينزّل النسخة الجديدة وبيستبدل القديمة في مكانها.
 */
export async function refreshVersionedCache<T>(options: {
  key: string;
  table: string;
  visibleOnly?: boolean;
  filters?: DatasetFilter[];
  fetchRows: () => Promise<T[]>;
}): Promise<{ rows: T[]; changed: boolean }> {
  const probe = await probeDatasetVersion(options.table, {
    visibleOnly: options.visibleOnly,
    filters: options.filters,
  });
  const cached = await readVersionedCache<T>(options.key);
  if (probe && cached?.v && probe.version === cached.v) {
    return { rows: cached.rows, changed: false };
  }
  const rows = await options.fetchRows();
  // فشل أو رد فاضي: مش بنمسح اللي على الجهاز.
  if (!rows.length) return { rows: cached?.rows ?? [], changed: false };
  await saveVersionedCache(options.key, probe?.version ?? null, rows);
  return { rows, changed: true };
}
