// src/lib/heroBaseStats.ts
//
// ستات البطل الأساسية بتيجي من عمود heroes.base_stats (jsonb) اللي بيتجمع من
// مصادر منشورة. العمود ده لسه مش موجود في كل البيئات، وبعض الأبطال مالهمش
// ستات منشورة أصلًا، فالقارئ هنا **دفاعي بالكامل**:
// - لو العمود مش موجود / null / {} → مفيش داتا (مش أصفار).
// - لو فيه ماركر "no_published_stats" → حالة «مالهوش ستات منشورة».
// - أسماء المفاتيح بتتقري بأكتر من صيغة (camelCase وsnake_case) عشان اختلاف
//   التسمية مايكسرش الشاشة بصمت.
//
// ومفيش أي رقم مخترع: نسبة تقليل الضرر بتاخد من الداتا نفسها لو موجودة، ولو
// مش موجودة بنعرض القيمة من غير نسبة.

import { BuildItem, computeBuildTotals } from "./buildTotals";

type Dict = Record<string, unknown>;

const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(n)) return n;
  }
  return null;
};

const pick = (o: Dict, keys: string[]): unknown => {
  for (const k of keys) {
    if (o[k] !== undefined && o[k] !== null) return o[k];
  }
  return undefined;
};

/** اسم المورد من نوعه (طاقة/مانا) — الداتا بتبعت النوع كده. */
const resourceLabel = (raw: unknown): string => {
  const s = String(raw ?? "").toLowerCase();
  if (!s) return "المورد";
  if (s.includes("mana")) return "المانا";
  if (s.includes("energy")) return "الطاقة";
  if (s.includes("rage")) return "الغضب";
  return String(raw);
};

export type HeroStatRow = {
  key: string;
  label: string;
  base: number;
  /** نسبة جاهزة من الداتا (تقليل ضرر) لو موجودة */
  reductionPct?: number | null;
  /** وحدة العرض */
  unit?: string;
  /** هل الرقم نسبة (سرعة هجوم/حرجة) فمينفعش يتجمع كرقم صريح */
  percent?: boolean;
};

export type HeroBaseStats = {
  rows: HeroStatRow[];
  /** melee / ranged */
  attackRange: string | null;
  /** نص إضافي زي «المورد: المانا» */
  resourceName: string | null;
};

export type HeroStatsResult =
  | { state: "ok"; stats: HeroBaseStats }
  | { state: "no_published" }
  | { state: "missing" };

/**
 * بيقرا base_stats من غير ما يفترض شكل واحد. بيرجع حالة صريحة بدل null مبهم.
 */
export function readHeroBaseStats(raw: unknown): HeroStatsResult {
  if (raw === null || raw === undefined) return { state: "missing" };
  if (typeof raw === "string") {
    return raw.trim().toLowerCase().includes("no_published_stats")
      ? { state: "no_published" }
      : { state: "missing" };
  }
  if (typeof raw !== "object") return { state: "missing" };
  const top = raw as Dict;
  if (Object.keys(top).length === 0) return { state: "missing" };

  // الشكل اللي وصل من الداتا: { status, level, stats: {...} } — ولو حد خزّن
  // الستات نفسها على المستوى الأول بنقراها برضه.
  const status = typeof top.status === "string" ? top.status.toLowerCase() : "";
  if (status.includes("no_published_stats")) return { state: "no_published" };
  const nested = top.stats;
  const o: Dict =
    nested && typeof nested === "object" && !Array.isArray(nested) ? (nested as Dict) : top;
  if (Object.keys(o).length === 0) return { state: "no_published" };

  const marker = pick(o, ["marker", "noPublishedStats", "no_published_stats", "status"]);
  if (typeof marker === "string" && marker.toLowerCase().includes("no_published_stats")) {
    return { state: "no_published" };
  }
  if (marker === true) return { state: "no_published" };

  const rows: HeroStatRow[] = [];
  const push = (
    key: string,
    label: string,
    valueKeys: string[],
    reductionKeys: string[] = [],
    opts: { unit?: string; percent?: boolean; hidden?: boolean } = {},
  ) => {
    if (opts.hidden) return;
    const value = num(pick(o, valueKeys));
    if (value === null) return;
    rows.push({
      key,
      label,
      base: value,
      reductionPct: reductionKeys.length ? num(pick(o, reductionKeys)) : null,
      unit: opts.unit,
      percent: opts.percent,
    });
  };

  push("maxHp", "الصحة القصوى", ["max_hp", "maxHp", "maxHealth", "hp"]);
  const resourceType = String(pick(o, ["resource_type", "resourceType"]) ?? "").toLowerCase();
  const resourceIsNone = resourceType === "none" || resourceType === "unspecified";
  push(
    "resource",
    `الحد الأقصى للمورد`,
    ["max_resource", "maxResource", "maxMana", "max_mana"],
    [],
    { hidden: resourceIsNone },
  );
  push("physicalAttack", "الهجوم الجسدي", ["physical_attack", "physicalAttack", "physAttack"]);
  push("magicAttack", "الهجوم السحري", ["magic_attack", "magicAttack", "magicPower"]);
  push(
    "physicalArmor",
    "الدفاع الجسدي",
    ["physical_armor", "physicalArmor", "armor"],
    [
      "physical_armor_reduction_pct",
      "physicalArmorReduction",
      "physical_armor_reduction",
      "physicalReduction",
    ],
  );
  push(
    "magicDefense",
    "الدفاع السحري",
    ["magic_defense", "magicDefense", "magicResist"],
    [
      "magic_defense_reduction_pct",
      "magicDefenseReduction",
      "magic_defense_reduction",
      "magicReduction",
    ],
  );
  push("movementSpeed", "سرعة الحركة", ["movement_speed", "movementSpeed", "moveSpeed"]);
  push("hpRegen5s", "استعادة الصحة / 5 ثواني", [
    "hp_regen_per_5s",
    "hpRegen5s",
    "hpRegenPer5s",
    "hpRegen",
  ]);
  push("resourceRegen", "استعادة المورد", [
    "resource_regen_per_5s",
    "resourceRegen",
    "manaRegen",
  ]);
  push("attackSpeed", "سرعة الهجوم", ["attack_speed_pct", "attackSpeed", "attack_speed"], [], {
    percent: true,
  });
  push("critDamage", "ضرر الحرجة", ["crit_damage_pct", "critDamage", "crit_damage"], [], {
    percent: true,
  });

  if (rows.length === 0) {
    // المفاتيح كلها غريبة علينا: بنعتبرها «موجودة لكن مش مقروءة» عشان
    // الشاشة تقول الحقيقة بدل ما تعرض صفر.
    return { state: "missing" };
  }

  const rangeRaw = pick(o, ["attack_range", "attackRange", "range"]);
  const attackRange =
    typeof rangeRaw === "string"
      ? rangeRaw.toLowerCase().includes("range") || rangeRaw.includes("بعيد")
        ? "بعيد"
        : rangeRaw.toLowerCase().includes("melee") || rangeRaw.includes("قريب")
          ? "قريب"
          : String(rangeRaw)
      : null;

  const resourceRaw = resourceIsNone ? null : pick(o, ["resource_type", "resourceType"]);
  return {
    state: "ok",
    stats: {
      rows,
      attackRange,
      resourceName: resourceRaw ? resourceLabel(resourceRaw) : null,
    },
  };
}

/**
 * خريطة اسم سمة المعدة (بالعربي زي ما هو في الداتا) → مفتاح ستات البطل.
 * بتستخدم عشان نعرف زيادة المعدات بتحط على أنهي ستات.
 */
const ITEM_ATTR_TO_STAT: { match: RegExp; key: string; percent?: boolean }[] = [
  { match: /^الصحة القصوى|^صحة قصوى|^الصحة$/, key: "maxHp" },
  { match: /^الهجوم الجسدي|^هجوم جسدي/, key: "physicalAttack" },
  { match: /^الهجوم السحري|^هجوم سحري/, key: "magicAttack" },
  { match: /^الدفاع الجسدي|^دفاع جسدي/, key: "physicalArmor" },
  { match: /^الدفاع السحري|^دفاع سحري/, key: "magicDefense" },
  { match: /سرعة الحركة/, key: "movementSpeed" },
  // المعدات بتكتب الاستعادة «/٥ث» — نفس وحدة ستات البطل، فبتتجمع زي ما هي.
  { match: /استعادة الصحة/, key: "hpRegen5s" },
  { match: /استعادة المانا|استعادة المورد/, key: "resourceRegen" },
  { match: /سرعة الهجوم/, key: "attackSpeed", percent: true },
  // معدل الحرجة وضرر الحرجة سمتين مختلفتين: كل واحدة ليها سطرها واسمها.
  { match: /معدل الضربة الحرجة|^معدل حرجة/, key: "critRate", percent: true },
  { match: /ضرر الضربة الحرجة|ضرر حرجة/, key: "critDamage", percent: true },
];

/**
 * سمات زيادتها نسبة مئوية لكن ستات البطل الأساسية بتاعتها مطلقة (سرعة الحركة
 * 370 مثلًا)، فالنسبة مش بتتجمع على الرقم — بتتعرض كمجموع لوحده زي ما المصدر
 * بيعمل، لأن القيمة اللي النسبة بتتقاس عليها بتتغير بالليفل والمعدات.
 */
const PERCENT_DELTA_ONLY = new Set<string>();

/** ستات أساسها نسبة مئوية: زيادة المعدة بتتجمع على السطر نفسه مش في سطر منفصل. */
const PERCENT_STAT_KEYS = new Set<string>(["attackSpeed", "critRate", "critDamage"]);

/** نسبة على سمة ليها أساس ثابت (سرعة الحركة): بتتعرض في سطر مستقل. */
const PERCENT_ROW_KEYS: Record<string, string> = { movementSpeed: "movementSpeedPct" };
const PERCENT_ROW_META: Record<string, { label: string }> = {
  movementSpeedPct: { label: "سرعة الحركة %" },
};

/** ستات مالهاش سطر أساسي في الداتا لكن المعدات بتضيف عليها (معدل الحرجة = 0%). */
const EXTRA_STAT_ROWS: Record<string, { label: string; percent?: boolean }> = {
  critRate: { label: "معدل الضربة الحرجة", percent: true },
};

export type HeroWithItemsRow = HeroStatRow & {
  /** زيادة المعدات على الستات دي */
  itemsDelta: number;
  /** إجمالي بعد المعدات — الأساسي + زيادة المعدات */
  total: number;
  /** الزيادة نسبة مئوية على ستات مطلقة، فمبتتجمعش على الرقم */
  deltaOnly?: boolean;
};

/** بيحسب ستات البطل + المعدات: كل سطر فيه الأساسي وزيادة المعدات والإجمالي. */
export function applyItemsToHero(
  stats: HeroBaseStats,
  build: (BuildItem | null)[],
): HeroWithItemsRow[] {
  const itemTotals = computeBuildTotals(build).map;
  // بنلف على خريطة سمات المعدات بالعربي ونحوّلها لمفاتيح ستات البطل.
  // الجزء الثابت بيتجمع على ستات البطل، والجزء النسبة بيتعرض في سطر لوحده —
  // خلطهم كان بيخلي البوت (+50 سرعة حركة) يتجمع كأنه 50%.
  const deltas = new Map<string, number>();
  const percentDeltas = new Map<string, number>();
  itemTotals.forEach((value, label) => {
    const rule = ITEM_ATTR_TO_STAT.find((r) => r.match.test(label));
    if (!rule) return;
    const flatPart = value.flat ?? (value.pct ? 0 : value.value);
    const pctPart = value.pct ? value.value : 0;
    if (flatPart) deltas.set(rule.key, (deltas.get(rule.key) || 0) + flatPart);
    if (pctPart) {
      // سرعة الهجوم ومعدل/ضرر الحرجة أساسها نسبة أصلًا، فزيادة المعدة النسبة
      // بتتجمع على السطر نفسه (كانت بتضيع في خريطة منفصلة والسطر يفضل على
      // الأساسي 10% رغم إن المعدات بتضيف +125%).
      if (PERCENT_STAT_KEYS.has(rule.key)) {
        deltas.set(rule.key, (deltas.get(rule.key) || 0) + pctPart);
      } else {
        const key = PERCENT_ROW_KEYS[rule.key] ?? rule.key;
        percentDeltas.set(key, (percentDeltas.get(key) || 0) + pctPart);
      }
    }
  });

  const rows: HeroWithItemsRow[] = stats.rows.map((row) => {
    const delta = deltas.get(row.key) || 0;
    const deltaOnly = PERCENT_DELTA_ONLY.has(row.key);
    return {
      ...row,
      itemsDelta: delta,
      total: deltaOnly ? row.base : row.base + delta,
      deltaOnly,
    };
  });

  // سمة زي معدل الحرجة مالهاش سطر أساسي في الداتا (أساسها صفر)، فبنطلّع لها
  // سطر لما المعدات تضيف عليها، عشان كل زيادة تبقى ظاهرة في السطر الصح.
  // سطور النسب (سرعة الحركة %) — رقم لوحده، مش متجمع على الأساس الثابت.
  Object.entries(PERCENT_ROW_META).forEach(([key, meta]) => {
    const delta = percentDeltas.get(key) || 0;
    if (!delta) return;
    rows.push({
      key,
      label: meta.label,
      base: 0,
      itemsDelta: delta,
      total: delta,
      percent: true,
    } as HeroWithItemsRow);
  });

  const known = new Set(stats.rows.map((row) => row.key));
  Object.entries(EXTRA_STAT_ROWS).forEach(([key, meta]) => {
    if (known.has(key)) return;
    const delta = deltas.get(key) || 0;
    if (!delta) return;
    rows.push({
      key,
      label: meta.label,
      base: 0,
      reductionPct: null,
      percent: meta.percent,
      itemsDelta: delta,
      total: delta,
    });
  });

  return rows;
}

/**
 * خريطة سمات الأركانا (زي ما بتطلع من نص الفائدة بالعربي) → مفتاح ستات البطل.
 * اللي مش موجود هنا (اختراق، حرجة، سرقة حياة، تقليل تهدئة) مالوش سطر في ستات
 * البطل الأساسية، فبيتعرض كمجموع لوحده بدل ما يتحسب غلط.
 */
const ARCANA_ATTR_TO_STAT: { match: RegExp; key: string }[] = [
  { match: /هجوم بدني/, key: "physicalAttack" },
  { match: /هجوم سحري/, key: "magicAttack" },
  { match: /دفاع بدني/, key: "physicalArmor" },
  { match: /دفاع سحري/, key: "magicDefense" },
  { match: /صحة قصوى/, key: "maxHp" },
  { match: /سرعة حركة/, key: "movementSpeed" },
  { match: /سرعة هجوم/, key: "attackSpeed" },
];

export type HeroWithArcanaRow = HeroStatRow & {
  /** زيادة الأركانا على الستات دي */
  arcanaDelta: number;
  /** الأساسي + الأركانا */
  total: number;
  /** الزيادة نسبة على ستات مطلقة (سرعة حركة)، فبتتعرض كمجموع بس */
  deltaOnly?: boolean;
};

/** بيحسب ستات البطل الأساسية + مجموع الأركانا عليها. */
export function applyArcanaToHero(
  stats: HeroBaseStats,
  totals: Map<string, { value: number; pct: boolean }>,
): { rows: HeroWithArcanaRow[]; leftovers: { label: string; value: number; pct: boolean }[] } {
  const deltas = new Map<string, number>();
  const used = new Set<string>();
  totals.forEach((stat, label) => {
    const rule = ARCANA_ATTR_TO_STAT.find((r) => r.match.test(label));
    if (!rule) return;
    used.add(label);
    deltas.set(rule.key, (deltas.get(rule.key) || 0) + stat.value);
  });

  const rows = stats.rows.map((row) => {
    const delta = deltas.get(row.key) || 0;
    const deltaOnly = PERCENT_DELTA_ONLY.has(row.key);
    return {
      ...row,
      arcanaDelta: delta,
      total: deltaOnly ? row.base : row.base + delta,
      deltaOnly,
    };
  });

  const leftovers = [...totals.entries()]
    .filter(([label]) => !used.has(label))
    .map(([label, stat]) => ({ label, value: stat.value, pct: stat.pct }));

  return { rows, leftovers };
}
