// سجل تعديلات اللعبة (باتش نوتس) بشكل منظم: موسم ← بطل ← مهارة ← حقل اتغير.
//
// الأرقام والنصوص الإنجليزية بتيجي جاهزة من السحب الرسمي (assets/data/patch-notes
// و public/data/patch-notes) ومابتتفبركش هنا. الملف ده بيحوّلها لشكل الواجهة:
// اسم الحقل بالعربي، والقيمة قبل/بعد مفصولة عن الزيادة اللي جنبها،
// ونوع التغيير (زيادة/نقصان) ولو الحقل «الأقل أحسن» بيتقلب الحكم.
//
// أي حقل مش في القاموس بيتعرض إنجليزي زي ما هو بدل ما يتترجم غلط.

import { Hero } from "../store/slices/heroesSlice";
import { getHeroSkills, localizedText } from "../components/heroes/heroData";

type HeroSkill = ReturnType<typeof getHeroSkills>[number];

export type PatchChangeKind = "buff" | "nerf" | "flat" | "adjust" | "note" | "new";

/** تغيير واحد في حقل: ضرر، تبريد، مدى، مدة صعق... */
export interface PatchFieldChange {
  id?: string;
  /** اسم الحقل بالعربي، أو الإنجليزي لو مش في القاموس. */
  field: string;
  fieldEn?: string;
  kind: PatchChangeKind;
  before?: string;
  /** الزيادة اللي جنب الرقم القديم: «(+120% هجوم فيزيائي إضافي)». */
  beforeNote?: string;
  after?: string;
  afterNote?: string;
  /** شرح نصي (إنجليزي من المقال الأصلي) بيتعرض سطر تحت. */
  note?: string;
}

/** كل التغييرات اللي نزلت على مهارة واحدة في موسم واحد. */
export interface PatchSkillChange {
  /** Skill 1 / Skill 2 / Ultimate / Passive زي ما المقال بيكتبها. */
  skillLabelEn?: string;
  /** اسم المهارة العربي من بيانات التطبيق. */
  nameAr?: string;
  /** الاسم الإنجليزي الرسمي، بيتعرض صغير تحت العربي. */
  nameEn?: string;
  /** نفس أيقونة المهارة اللي في شاشة البطل. */
  iconUrl?: string;
  changes: PatchFieldChange[];
}

/** تعديلات بطل واحد: مهاراته + أي تعديل عام على أرقامه الأساسية. */
export interface PatchHeroChanges {
  heroId?: string;
  slug?: string;
  nameAr?: string;
  nameEn?: string;
  portraitUrl?: string;
  skills: PatchSkillChange[];
  /** تعديلات مش تابعة لمهارة — بتتعرض من غير أيقونة. */
  general: PatchFieldChange[];
}

/** موسم واحد: التاريخ وكل الأبطال اللي اتغيروا فيه. */
export interface PatchSeason {
  season?: number;
  seasonName?: string;
  publishedAt?: string;
  sourceUrl?: string;
  heroes: PatchHeroChanges[];
}

const LRI = "\u2066";
const PDI = "\u2069";
const NUMERIC_RUN = /([+\-\u2212]?\d[\d.,]*(?:\s*[\u2013-]\s*\d[\d.,]*)?%?)/g;

/**
 * عزل الأرقام LTR جوه نص عربي: من غيره ‎-1.5‎ بتطلع ‎1.5-‎ و ‎+120%‎ بتقفز
 * على الشمال.
 */
export function isolateNumbers(value: string): string {
  return value.replace(NUMERIC_RUN, (match) => `${LRI}${match}${PDI}`);
}

/** نص فيه كلمات إنجليزي كتير بيتعرض LTR بدل ما يتلخبط مع العربي. */
export function isLatinText(value: string): boolean {
  return /[A-Za-z]{3,}/.test(value);
}

/** «تعديل واحد» / «تعديلان» / «5 تعديلات». */
export function changeCountLabel(count: number): string {
  if (count <= 0) return "";
  if (count === 1) return "تعديل واحد";
  if (count === 2) return "تعديلان";
  if (count <= 10) return `${count} تعديلات`;
  return `${count} تعديل`;
}

/** «مهارة واحدة» / «مهارتان» / «3 مهارات». */
export function skillCountLabel(count: number): string {
  if (count <= 0) return "";
  if (count === 1) return "مهارة واحدة";
  if (count === 2) return "مهارتان";
  if (count <= 10) return `${count} مهارات`;
  return `${count} مهارة`;
}

/** «بطل واحد» / «بطلان» / «6 أبطال». */
export function heroCountLabel(count: number): string {
  if (count <= 0) return "";
  if (count === 1) return "بطل واحد";
  if (count === 2) return "بطلان";
  if (count <= 10) return `${count} أبطال`;
  return `${count} بطل`;
}

/** عنوان المهارة جوه الكارت: «المهارة 1» / «الالتيميت». */
export function skillRoleLabel(skill: PatchSkillChange, index: number): string {
  const label = (skill.skillLabelEn ?? "").toLowerCase();
  if (label.startsWith("ultimate")) return "الالتيميت";
  if (label.startsWith("passive")) return "كامنة";
  const numbered = /skill\s*(\d+)/.exec(label);
  if (numbered) return `المهارة ${numbered[1]}`;
  return `المهارة ${index + 1}`;
}

export function heroChangeCount(hero: PatchHeroChanges): number {
  return hero.general.length + hero.skills.reduce((sum, skill) => sum + skill.changes.length, 0);
}

export function heroSkillCount(hero: PatchHeroChanges): number {
  return hero.skills.filter((skill) => skill.changes.length > 0).length;
}

export function totalChanges(season: PatchSeason): number {
  return season.heroes.reduce((sum, hero) => sum + heroChangeCount(hero), 0);
}

// ---------------------------------------------------------------------------
// القاموس العربي: أسماء الحقول اللي بتيجي من المقال الإنجليزي.
// ---------------------------------------------------------------------------

const FIELD_AR: Record<string, string> = {
  "base damage": "الضرر الأساسي",
  damage: "الضرر",
  cooldown: "التبريد",
  range: "المدى",
  "movement speed": "سرعة الحركة",
  "attack speed": "سرعة الهجوم",
  "physical attack": "الهجوم الفيزيائي",
  "magical attack": "الهجوم السحري",
  "max health": "الصحة القصوى",
  health: "الصحة",
  "mana cost": "تكلفة المانا",
  "cast time": "زمن الإلقاء",
  "stun duration": "مدة الصعق",
  "slow duration": "مدة الإبطاء",
  "shield value": "قيمة الدرع",
  healing: "العلاج",
  "stack damage": "ضرر التراكم",
  "sweep damage": "ضرر الكنس",
  "unruly blade cooldown reduction": "تقليل تبريد «الشفرة الجامحة»",
  "non-hero unit execution threshold": "حد التنفيذ على الوحدات غير الأبطال",
  "enhanced melee basic attack recovery": "استرجاع الهجوم الأساسي المعزّز",
  "hardened jade strike single-hit damage": "ضرر الضربة الواحدة لـ«هاردند جيد سترايك»",
  "phase 1 base damage": "ضرر المرحلة 1",
  "phase 2 base damage": "ضرر المرحلة 2",
  "phase 1 stun duration": "مدة الصعق — المرحلة 1",
  "phase 2 launch": "انطلاق المرحلة 2",
  "phase 2 effect adjustments": "تعديلات تأثير المرحلة 2",
  "increased skill damage": "زيادة ضرر المهارة",
  "adjusted skill damage": "تعديل ضرر المهارة",
};

const WORD_AR: Array<[RegExp, string]> = [
  [/\bphase\s*(\d)\b/gi, "المرحلة $1"],
  [/\bbase damage\b/gi, "الضرر الأساسي"],
  [/\bcooldown reduction\b/gi, "تقليل التبريد"],
  [/\bcooldown\b/gi, "التبريد"],
  [/\bstun duration\b/gi, "مدة الصعق"],
  [/\bduration\b/gi, "المدة"],
  [/\bdamage\b/gi, "الضرر"],
  [/\brange\b/gi, "المدى"],
  [/\bsingle-hit\b/gi, "الضربة الواحدة"],
  [/\bstack\b/gi, "التراكم"],
  [/\bsweep\b/gi, "الكنس"],
  [/\bnew\b/gi, "جديد"],
];

/** اسم الحقل بالعربي؛ لو مش معروف بيرجع الإنجليزي زي ما هو. */
export function translateField(fieldEn?: string | null): string {
  if (!fieldEn) return "";
  const key = fieldEn
    .trim()
    .toLowerCase()
    .replace(/\s*\(new\)$/, "");
  const exact = FIELD_AR[key];
  if (exact) return fieldEn.trim().toLowerCase().endsWith("(new)") ? `${exact} (جديد)` : exact;
  let translated = fieldEn;
  for (const [pattern, replacement] of WORD_AR) {
    translated = translated.replace(pattern, replacement);
  }
  // لو لسه فيه كلمة إنجليزي طويلة، الحقل مش مفهوم بالكامل — نرجّع الأصلي.
  return /[A-Za-z]{3,}/.test(translated.replace(/\(.*?\)/g, "")) ? fieldEn : translated;
}

/** الوحدات والزيادات اللي جنب الرقم. */
function translateScaling(value: string): string {
  let output = value;
  output = output.replace(/(\d+(?:\.\d+)?)s\b/g, "$1 ث");
  output = output.replace(/per skill level/gi, "لكل مستوى");
  output = output.replace(/increases with hero level/gi, "يزيد مع مستوى البطل");
  output = output.replace(/extra Physical Attack/gi, "هجوم فيزيائي إضافي");
  output = output.replace(/extra Magical Attack/gi, "هجوم سحري إضافي");
  output = output.replace(/Physical Attack/gi, "هجوم فيزيائي");
  output = output.replace(/Magical Attack/gi, "هجوم سحري");
  output = output.replace(/extra Health/gi, "صحة إضافية");
  output = output.replace(/\bHealth\b/gi, "صحة");
  return output;
}

/** بيقسّم نص المقال لقيمة + زيادة جنبها + شرح طويل بعده. */
function splitChangeValue(raw: string): { value: string; note?: string; prose?: string } {
  const text = raw.trim();
  if (!text) return { value: "" };
  const tailMatch = /,?\s+(?:with|and|plus|where)\s+/i.exec(text) ?? /\s\+\s/.exec(text);
  const head = tailMatch ? text.slice(0, tailMatch.index) : text;
  const prose = tailMatch
    ? text
        .slice(tailMatch.index)
        .replace(/^[,;\s]+/, "")
        .trim()
    : undefined;
  const headMatch = /^(\S+)\s*(.*)$/.exec(head.trim());
  const value = headMatch ? headMatch[1] : head.trim();
  const rest = headMatch ? headMatch[2].trim() : "";
  return {
    value: translateScaling(value),
    note: rest ? translateScaling(rest) : undefined,
    prose: prose || undefined,
  };
}

const LOWER_IS_BETTER = /cooldown|cost|cast time|delay|charge time/i;

/**
 * نوع التغيير من اتجاه الرقم + طبيعة الحقل: التبريد لما يزيد ده تضعيف،
 * والضرر لما يزيد ده تقوية.
 */
function kindFor(fieldEn: string | null, direction: string | null): PatchChangeKind {
  const dir = (direction ?? "").toLowerCase();
  if (dir !== "up" && dir !== "down") return "adjust";
  const higherIsBetter = !LOWER_IS_BETTER.test(fieldEn ?? "");
  const better = dir === "up" ? higherIsBetter : !higherIsBetter;
  return better ? "buff" : "nerf";
}

type RawChange = {
  id?: string;
  field_en?: string | null;
  before?: string | null;
  after?: string | null;
  direction?: string | null;
  is_new?: boolean;
  note_en?: string | null;
};

function buildFieldChange(raw: RawChange): PatchFieldChange | null {
  const fieldEn = (raw.field_en ?? "").trim();
  const beforeRaw = (raw.before ?? "").trim();
  const afterRaw = (raw.after ?? "").trim();
  const noteEn = (raw.note_en ?? "").trim();
  if (!fieldEn && !beforeRaw && !afterRaw && !noteEn) return null;

  const isNew = !!raw.is_new;
  if (isNew) {
    const after = splitChangeValue(afterRaw);
    return {
      id: raw.id,
      field: translateField(fieldEn) || "حقل جديد",
      fieldEn: fieldEn || undefined,
      kind: "new",
      after: after.value || undefined,
      afterNote: after.note,
      note: noteEn ? translateScaling(noteEn) : after.prose,
    };
  }
  if (!fieldEn && noteEn) {
    return {
      id: raw.id,
      field: translateField(noteEn) || noteEn,
      kind: "note",
      note: isLatinText(translateField(noteEn)) ? noteEn : undefined,
    };
  }
  const before = splitChangeValue(beforeRaw);
  const after = splitChangeValue(afterRaw);
  const kind = kindFor(fieldEn, raw.direction ?? null);
  return {
    id: raw.id,
    field: translateField(fieldEn) || fieldEn,
    fieldEn: fieldEn || undefined,
    kind,
    before: before.value || undefined,
    beforeNote: before.note,
    after: after.value || undefined,
    afterNote: after.note,
    note: noteEn ? translateScaling(noteEn) : (after.prose ?? before.prose),
  };
}

type RawSkill = {
  skill_order?: number;
  skill_no?: number | null;
  skill_label?: string;
  skill_name_en?: string;
  /** الاسم العربي وأيقونة المهارة من كتالوج الأبطال (بيكمّلهم السحب). */
  skill_name_ar?: string;
  skill_icon_url?: string;
  changes?: RawChange[];
};

type RawHero = {
  hero_slug?: string;
  hero_name_en?: string;
  hero_id?: string | number | null;
  /** الاسم العربي والصورة من الكتالوج — للبطل ولعيلة نسخه («(All)»). */
  hero_name_ar?: string;
  portrait_url?: string;
  hero_family?: string;
  season?: number;
  season_name?: string;
  kind_label_en?: string;
  date?: string;
  update_date?: string;
  source_url?: string;
  skills?: RawSkill[];
  changes?: RawChange[];
};

function buildSkill(raw: RawSkill): PatchSkillChange | null {
  const changes = (raw.changes ?? [])
    .map((change) => buildFieldChange(change))
    .filter((change): change is PatchFieldChange => change !== null);
  if (changes.length === 0) return null;
  return {
    skillLabelEn: raw.skill_label || (raw.skill_no ? `Skill ${raw.skill_no}` : undefined),
    nameEn: raw.skill_name_en || undefined,
    nameAr: raw.skill_name_ar || undefined,
    iconUrl: raw.skill_icon_url || undefined,
    changes,
  };
}

function buildHero(raw: RawHero): PatchHeroChanges | null {
  const skills = (raw.skills ?? [])
    .slice()
    .sort((a, b) => (a.skill_order ?? 0) - (b.skill_order ?? 0))
    .map((skill) => buildSkill(skill))
    .filter((skill): skill is PatchSkillChange => skill !== null);
  const general = (raw.changes ?? [])
    .map((change) => buildFieldChange(change))
    .filter((change): change is PatchFieldChange => change !== null);
  if (skills.length === 0 && general.length === 0) return null;
  return {
    heroId: raw.hero_id == null ? undefined : String(raw.hero_id),
    slug: raw.hero_slug,
    nameEn: raw.hero_name_en,
    nameAr: raw.hero_name_ar || undefined,
    portraitUrl: raw.portrait_url || undefined,
    skills,
    general,
  };
}

/** من ملف season-NN-by-hero.json: المهارات متجمعة جاهزة لصفحة البطل. */
export function buildSeasonsFromByHero(value: unknown): PatchSeason[] {
  if (!Array.isArray(value)) return [];
  const seasons = new Map<string, PatchSeason>();
  for (const entry of value as RawHero[]) {
    const hero = buildHero(entry);
    if (!hero) continue;
    const key = String(entry.season ?? "");
    const season =
      seasons.get(key) ??
      ({
        season: entry.season,
        seasonName: entry.season_name ?? (entry.season ? `الموسم ${entry.season}` : undefined),
        publishedAt: entry.update_date || entry.date,
        sourceUrl: entry.source_url,
        heroes: [],
      } as PatchSeason);
    season.heroes.push(hero);
    seasons.set(key, season);
  }
  return [...seasons.values()].sort((a, b) => (b.season ?? 0) - (a.season ?? 0));
}

/** من ملف season-NN-changes.json: صف لكل حقل، بيتجمع هنا لنفس الشكل. */
export function buildSeasonsFromChanges(value: unknown): PatchSeason[] {
  if (!Array.isArray(value)) return [];
  const seasons = new Map<string, PatchSeason>();
  type RawChangeRow = RawHero &
    RawChange & { skill_label?: string; skill_no?: number | null; skill_name_en?: string };
  for (const row of value as RawChangeRow[]) {
    const key = String(row.season ?? "");
    const season =
      seasons.get(key) ??
      ({
        season: row.season,
        seasonName: row.season_name ?? (row.season ? `الموسم ${row.season}` : undefined),
        publishedAt: row.update_date || row.date,
        sourceUrl: row.source_url,
        heroes: [],
      } as PatchSeason);
    const heroKey = row.hero_slug ?? row.hero_name_en ?? "";
    let hero = season.heroes.find((entry) => (entry.slug ?? entry.nameEn) === heroKey);
    if (!hero) {
      hero = {
        heroId: row.hero_id == null ? undefined : String(row.hero_id),
        slug: row.hero_slug,
        nameEn: row.hero_name_en,
        nameAr: row.hero_name_ar || undefined,
        portraitUrl: row.portrait_url || undefined,
        skills: [],
        general: [],
      };
      season.heroes.push(hero);
    }
    seasons.set(key, season);
    const change = buildFieldChange(row);
    if (!change) continue;
    if (!row.field_en && row.note_en) {
      hero.general.push(change);
      continue;
    }
    const label = row.skill_label ?? (row.skill_no ? `Skill ${row.skill_no}` : "");
    let skill = hero.skills.find((entry) => entry.skillLabelEn === label);
    if (!skill) {
      skill = {
        skillLabelEn: label || undefined,
        nameEn: row.skill_name_en || undefined,
        changes: [],
      };
      hero.skills.push(skill);
    }
    skill.changes.push(change);
    seasons.set(key, season);
  }
  return [...seasons.values()].sort((a, b) => (b.season ?? 0) - (a.season ?? 0));
}

// ---------------------------------------------------------------------------
// ربط الداتا بأبطال التطبيق: الاسم العربي والأيقونة من عندنا، مش من المقال.
// ---------------------------------------------------------------------------

function normalizeName(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u064b-\u065f\u0670\s.,،؛:!?()[\]{}'"`~\-_/\\]+/g, "");
}

export function findHero(heroes: Hero[], hero: PatchHeroChanges): Hero | undefined {
  if (hero.heroId) {
    const byId = heroes.find((entry) => String(entry.id) === hero.heroId);
    if (byId) return byId;
  }
  const target = normalizeName(hero.nameEn ?? "");
  if (!target) return undefined;
  return heroes.find((entry) => {
    const name = entry.name as { ar?: string; en?: string } | undefined;
    return normalizeName(name?.en ?? "") === target;
  });
}

/** مكان المهارة جوه مصفوفة مهارات التطبيق من عنوانها في المقال. */
export function skillIndexForLabel(labelEn: string | undefined, skills: HeroSkill[]): number {
  const label = (labelEn ?? "").toLowerCase();
  if (label.startsWith("ultimate"))
    return skills.findIndex((skill) => skill.isUlt || skill.skillType === "ultimate");
  if (label.startsWith("passive"))
    return skills.findIndex((skill) => skill.isPassive || skill.skillType === "passive");
  const numbered = /skill\s*(\d+)/.exec(label);
  if (numbered) {
    const index = Number(numbered[1]);
    const byIndex = skills.findIndex((skill) => skill.skillIndex === index);
    if (byIndex >= 0) return byIndex;
    const numberedSkills = skills.filter((skill) => !skill.isPassive && !skill.isUlt);
    const target = numberedSkills[index - 1];
    return target ? skills.indexOf(target) : -1;
  }
  return -1;
}

function appSkillFor(patchSkill: PatchSkillChange, appSkills: HeroSkill[]): HeroSkill | undefined {
  const index = skillIndexForLabel(patchSkill.skillLabelEn, appSkills);
  return index >= 0 ? appSkills[index] : undefined;
}

/**
 * بيكمّل التعديلات باسم البطل والمهارة بالعربي وأيقونة المهارة من بيانات
 * التطبيق. الأيقونة مش بتيجي من المقال، ولو المهارة مش موجودة بنسيبها فاضية.
 */
function decodeNameEn(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const en = (value as { en?: string }).en;
  return en ? en : undefined;
}

export function attachHeroData(hero: PatchHeroChanges, appHero?: Hero): PatchHeroChanges {
  if (!appHero) return hero;
  const appSkills = getHeroSkills(appHero.skills);
  return {
    ...hero,
    nameAr: localizedText(appHero.name) || hero.nameAr,
    portraitUrl:
      hero.portraitUrl ||
      appHero.image_url ||
      (appHero as unknown as { full_image_url?: string }).full_image_url ||
      undefined,
    skills: hero.skills.map((skill) => {
      const appSkill = appSkillFor(skill, appSkills);
      return {
        ...skill,
        nameAr: localizedText(appSkill?.name) || skill.nameAr,
        nameEn: skill.nameEn || decodeNameEn(appSkill?.name),
        iconUrl: appSkill?.image_url || skill.iconUrl,
      };
    }),
  };
}

export function attachSeasonHeroes(season: PatchSeason, heroes: Hero[]): PatchSeason {
  return {
    ...season,
    heroes: season.heroes.map((hero) => attachHeroData(hero, findHero(heroes, hero))),
  };
}
