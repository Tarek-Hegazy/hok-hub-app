// src/lib/heroMatchups.ts
//
// منطق شاشة «المواجهات»: بيحسب مين أقوى ضد تشكيلة معيّنة من بيانات
// `goodAgainstHeroIds` / `weakAgainstHeroIds` اللي جاية مع قايمة الأبطال.
//
// قاعدة الحساب لكل (بطل مرشّح × بطل في التشكيلة):
//   • الطرفين متفقين إنه بيغلبه (المرشّح قاله + الخصم حاطه في «ضعيف ضد») = +٣
//   • طرف واحد قالها                                                    = +١
//   • الاتنين قالوا في الاتجاهين (بيانات متضاربة)                        = ٠ ومعلّم
//   • الطرفين متفقين إنه بيخسر                                          = −٣
//   • طرف واحد قال إنه بيخسر                                            = −١
// والمجموع على كل أبطال التشكيلة = صافي النتيجة.
//
// الترتيب: التغطية الأول (كام بطل من التشكيلة عنده أي علاقة مسجّلة)، وبعدين
// صافي النتيجة — لأن الداتا الحالية رقيقة: أحسن مرشّح غالبًا عنده علاقة
// مسجّلة مع بطل أو اتنين بس، فالتغطية الأوسع أصدق من رقم أعلى مبني على
// علاقة واحدة.

import { Hero } from "../store/slices/heroesSlice";
import { probeDatasetVersion } from "./datasetVersion";
import { readCache, saveCache } from "./offlineCache";
import { supabase } from "./supabaseClient";

/**
 * كاش داتا المواجهات على الجهاز: الشاشات التلاتة (كونتر الهيرو، كونتر التيم،
 * المواجهة) بتقرا منه أوفلاين بعد أول تحميل ناجح. الحجم ~٤٠ كيلو للـ121 بطل
 * (٣ مصفوفات أيديهات + أسباب)، يعني مش تقيل على التخزين.
 */
const MATCHUP_CACHE_KEY = "matchup-heroes:v2";

/**
 * الشكل المخزّن: { v, rows } — نفس نمط datasetVersion. البصمة هي بصمة جدول
 * heroes نفسه، فأي تعديل في الأبطال أو المواجهات أو base_stats بيغيّرها،
 * والكاش بيتجدد لوحده في أول فتح بعد كده.
 */
type MatchupCache = { v: string | null; rows: Hero[] };
import { localizedText } from "../components/heroes/heroData";
import { toLatinDigits } from "./format";

/** الخمس مسارات زي ما هي مكتوبة في الداتا بالحرف. */
export const COUNTER_LANES = [
  { key: "مسار الاشتباك", label: "كلاش لين", art: "clash" as const },
  { key: "قتال الأدغال", label: "أدغال", art: "jungle" as const },
  { key: "المسار الأوسط", label: "وسط", art: "mid" as const },
  { key: "مسار الحصاد", label: "حصاد", art: "farm" as const },
  { key: "تجوّل", label: "روام/داعم", art: "roam" as const },
];

export const COUNTER_LANE_KEYS = COUNTER_LANES.map((lane) => lane.key);

/**
 * أرقام لاتينية في كل التطبيق (قرار طارق ٢٤ ديسمبر: «مفيش أرقام عربية-هندية
 * خالص»). الاسم قديم واتساب لكل نقاط الاستخدام، والدالة بترجّع النص لاتيني.
 */
export function arabicDigits(value: number | string): string {
  return toLatinDigits(String(value));
}

export function heroLane(hero: Hero | null | undefined): string {
  if (!hero) return "";
  const lane = hero.lane;
  if (Array.isArray(lane)) return localizedText(lane[0]);
  return localizedText(lane as never);
}

export function heroRole(hero: Hero | null | undefined): string {
  if (!hero) return "";
  const role = hero.role as never;
  if (Array.isArray(role)) return localizedText(role[0]);
  return localizedText(role);
}

export function heroName(hero: Hero | null | undefined): string {
  if (!hero) return "";
  return localizedText(hero.name, "بطل غير معروف");
}

export interface MatchupRow {
  hero: Hero;
  /** صافي النتيجة: موجب = بيغلب أبطال من التشكيلة، سالب = بيخسر قدامهم. */
  score: number;
  /** كام بطل من التشكيلة عنده أي علاقة مسجّلة معاه (٠..طول التشكيلة). */
  evidence: number;
  /** علاقات متضاربة اتجاهها مش محسوب في النتيجة. */
  contradictions: number;
  beats: Hero[];
  loses: Hero[];
}

/**
 * أعمدة المواجهات مش ضمن HERO_LIST_COLUMNS (قايمة الأبطال بتتنزّل خفيفة)،
 * فشاشة النتايج بتجيبها لوحدها للـ121 بطل — استعلام واحد صغير.
 */
export const MATCHUP_COLUMNS =
  "id,lane,name,role,tier,stats,image_url,full_image_url,goodAgainstHeroIds,weakAgainstHeroIds,partnerHeroIds,matchupReasons,base_stats";

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

export async function fetchMatchupHeroes(): Promise<Hero[]> {
  const cached = await readCache<MatchupCache>(MATCHUP_CACHE_KEY);
  const rows = cached?.rows ?? [];
  const version = await probeDatasetVersion("heroes").catch(() => null);
  if (rows.length > 0) {
    if (!version || version.version === cached?.v) return rows;
    void refreshMatchupHeroes(version.version);
    return rows;
  }
  return refreshMatchupHeroes(version?.version ?? null);
}

/** إحصائيات البطل الأساسية من نفس الكاش — أوفلاين بترجع اللي متخزن. */
export async function fetchHeroBaseStatsRaw(heroId: string): Promise<unknown> {
  const pool = await fetchMatchupHeroes();
  const row = pool.find((hero) => String(hero.id) === String(heroId)) as unknown as
    | { base_stats?: unknown }
    | undefined;
  return row?.base_stats ?? null;
}

/** القراءة من السيرفر + حفظ الكاش. لو فشلت (أوفلاين) بترجع الكاش أو فاضي. */
async function refreshMatchupHeroes(version: string | null = null): Promise<Hero[]> {
  // عمود matchupReasons بيتضاف بميجريشن. لو لسه مش موجود بنجيب الأعمدة القديمة
  // بدل ما الشاشة تفضل فاضية، والسبب بيظهر أول ما العمود يبقى موجود.
  let response = await supabase
    .from("heroes")
    .select(MATCHUP_COLUMNS)
    .order("id", { ascending: true });
  if (response.error) {
    // نفس شكل الرد بالظبط، بس بأعمدة أقل — الكاست عشان الـgeneric بيتبني
    // من نص الأعمدة، والنص التاني بيدي نوع تاني.
    response = (await supabase
      .from("heroes")
      .select(MATCHUP_COLUMNS.replace(",matchupReasons", ""))
      .order("id", { ascending: true })) as typeof response;
  }
  const { data, error } = response;
  if (error || !Array.isArray(data)) {
    return (await readCache<MatchupCache>(MATCHUP_CACHE_KEY))?.rows ?? [];
  }
  const heroes = (data as unknown as Record<string, unknown>[]).map((row) => {
    const hero = { ...row, id: String(row.id) } as unknown as Hero;
    hero.goodAgainstHeroIds = idsOf(parseMaybeJson(row.goodAgainstHeroIds));
    hero.weakAgainstHeroIds = idsOf(parseMaybeJson(row.weakAgainstHeroIds));
    hero.partnerHeroIds = idsOf(parseMaybeJson(row.partnerHeroIds));
    return hero;
  });
  if (heroes.length > 0) {
    const stamp = version ?? (await probeDatasetVersion("heroes").catch(() => null))?.version ?? null;
    void saveCache<MatchupCache>(MATCHUP_CACHE_KEY, { v: stamp, rows: heroes });
  }
  return heroes;
}

function idsOf(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list.map((value) => String(value));
}

/** بيحسب صف لكل بطل مش موجود في التشكيلة، مرتّب بالجاهزية للعرض. */
export function scoreHeroes(allHeroes: Hero[], lineup: Hero[]): MatchupRow[] {
  const lineupIds = new Set(lineup.map((hero) => String(hero.id)));

  return allHeroes
    .filter((hero) => !lineupIds.has(String(hero.id)))
    .map((candidate) => {
      const candidateId = String(candidate.id);
      const ownGood = idsOf(candidate.goodAgainstHeroIds);
      const ownWeak = idsOf(candidate.weakAgainstHeroIds);
      let score = 0;
      let evidence = 0;
      let contradictions = 0;
      const beats: Hero[] = [];
      const loses: Hero[] = [];

      for (const enemy of lineup) {
        const enemyId = String(enemy.id);
        const enemyGood = idsOf(enemy.goodAgainstHeroIds);
        const enemyWeak = idsOf(enemy.weakAgainstHeroIds);

        // candidateId في enemyWeak يعني الخصم نفسه معترف إنه ضعيف قدامه.
        const beatsSignals =
          (ownGood.includes(enemyId) ? 1 : 0) + (enemyWeak.includes(candidateId) ? 1 : 0);
        // candidateId في enemyGood يعني الخصم بيغلبه.
        const losesSignals =
          (enemyGood.includes(candidateId) ? 1 : 0) + (ownWeak.includes(enemyId) ? 1 : 0);

        if (beatsSignals > 0 && losesSignals > 0) {
          // الطرفين قالوا في الاتجاهين — بنستبعدها بدل ما نخمّن.
          contradictions += 1;
          evidence += 1;
          continue;
        }
        if (beatsSignals === 2) {
          score += 3;
          evidence += 1;
          beats.push(enemy);
        } else if (beatsSignals === 1) {
          score += 1;
          evidence += 1;
          beats.push(enemy);
        } else if (losesSignals === 2) {
          score -= 3;
          evidence += 1;
          loses.push(enemy);
        } else if (losesSignals === 1) {
          score -= 1;
          evidence += 1;
          loses.push(enemy);
        }
      }

      return { hero: candidate, score, evidence, contradictions, beats, loses };
    })
    .sort((a, b) => {
      if (b.evidence !== a.evidence) return b.evidence - a.evidence;
      if (b.score !== a.score) return b.score - a.score;
      return a.loses.length - b.loses.length;
    });
}

/**
 * أساس الاختيار: مواجهة مسجّلة ولا ترشيح.
 * «مواجهة» = فيه علاقة مسجّلة من المصدر العالمي. «ترشيح» = مفيش علاقة، فبنرشّح
 * أعلى بطل في المسار بالتير ونسبة الفوز من الإحصاءات اللي عندنا — ومابنقولش إنه
 * بيغلب حد، والشاشة بتكتب «ترشيح» صريحة.
 */
export type LaneBasis = "matchup" | "recommendation";

export interface LanePick {
  laneKey: string;
  row: MatchupRow | null;
  basis: LaneBasis | null;
}

const TIER_ORDER = ["S", "A", "B", "C", "D", "E"];

function tierRank(hero: Hero): number {
  const tier = String((hero as unknown as { tier?: string | null }).tier ?? "").toUpperCase();
  const index = TIER_ORDER.indexOf(tier);
  return index === -1 ? TIER_ORDER.length : index;
}

function heroWinRate(hero: Hero): number {
  const stats = (hero as unknown as { stats?: { winRate?: number } | null }).stats;
  const value = stats?.winRate;
  return typeof value === "number" ? value : 0;
}

/** أحسن بطل في كل مسار: مواجهة مسجّلة الأول، ولو مفيش — ترشيح بالتير. */
export function bestPerLane(rows: MatchupRow[]): LanePick[] {
  return COUNTER_LANES.map((lane) => {
    const inLane = rows.filter((row) => heroLane(row.hero) === lane.key);
    const matched = inLane
      .filter((row) => row.score > 0)
      .sort((a, b) => {
        if (b.evidence !== a.evidence) return b.evidence - a.evidence;
        if (b.score !== a.score) return b.score - a.score;
        return a.loses.length - b.loses.length;
      });
    if (matched[0]) return { laneKey: lane.key, row: matched[0], basis: "matchup" as LaneBasis };
    const fallback = [...inLane].sort((a, b) => {
      const byTier = tierRank(a.hero) - tierRank(b.hero);
      if (byTier !== 0) return byTier;
      return heroWinRate(b.hero) - heroWinRate(a.hero);
    });
    return {
      laneKey: lane.key,
      row: fallback[0] ?? null,
      basis: fallback[0] ? ("recommendation" as LaneBasis) : null,
    };
  });
}

/** أوحش الأبطال اللي المفروض ما تتختارش قدام التشكيلة دي. */
export function worstHeroes(rows: MatchupRow[], count = 3): MatchupRow[] {
  return rows
    .filter((row) => row.score < 0)
    .sort((a, b) => {
      if (b.evidence !== a.evidence) return b.evidence - a.evidence;
      return a.score - b.score;
    })
    .slice(0, count);
}

/** عدد الأبطال اللي مالهومش أي علاقة مسجّلة بالتشكيلة — بيتقال في سطر الصدق. */
export function countWithoutEvidence(rows: MatchupRow[]): number {
  return rows.filter((row) => row.evidence === 0).length;
}

// ─────────────────────────────────────────────────────────────────────────────
// وضع «فريقين»: مقارنة تشكيلتين. مفيش نتايج ماتشات في الداتا، فمفيش نسبة فوز
// هنا خالص — الرقم مرجّح (advantage) مبني على العلاقات المسجّلة بس.

export interface PairResult {
  /** موجب = a بيغلب b، سالب = a بيخسر قدام b. */
  score: number;
  /** فيه أي علاقة مسجّلة بين الاتنين؟ */
  evidence: number;
  /** الطرفين قالوا في الاتجاهين — مش محسوبة في النتيجة. */
  contradiction: boolean;
}

/** علاقة بطل واحد قدام بطل واحد بنفس قاعدة ±٣/±١. */
export function pairScore(a: Hero, b: Hero): PairResult {
  const aId = String(a.id);
  const bId = String(b.id);
  const aGood = idsOf(a.goodAgainstHeroIds);
  const aWeak = idsOf(a.weakAgainstHeroIds);
  const bGood = idsOf(b.goodAgainstHeroIds);
  const bWeak = idsOf(b.weakAgainstHeroIds);

  const beats = (aGood.includes(bId) ? 1 : 0) + (bWeak.includes(aId) ? 1 : 0);
  const loses = (bGood.includes(aId) ? 1 : 0) + (aWeak.includes(bId) ? 1 : 0);

  if (beats > 0 && loses > 0) return { score: 0, evidence: 1, contradiction: true };
  if (beats > 0) return { score: beats === 2 ? 3 : 1, evidence: 1, contradiction: false };
  if (loses > 0) return { score: loses === 2 ? -3 : -1, evidence: 1, contradiction: false };
  return { score: 0, evidence: 0, contradiction: false };
}

/**
 * قايمتي المواجهة لبطل واحد، بنفس قاعدة ±٣/±١ اللي في pairScore — عشان
 * شاشة «كونتر الهيرو» وصفحة البطل يقرأوا نفس الحساب بالحرف:
 * البطل بيغلب X لو X حاططه في «ضعيف ضده» أو البطل حاطط X في «بيغلبه».
 * 3 = الطرفين متفقين، 1 = طرف واحد. المتضارب (٠) مش بيتعرض في القايمتين.
 */
export interface RelationRow {
  hero: Hero;
  strength: number;
}

export function relationsFor(
  selected: Hero,
  allHeroes: Hero[],
): { beats: RelationRow[]; loses: RelationRow[] } {
  const beats: RelationRow[] = [];
  const loses: RelationRow[] = [];
  const selectedId = String(selected.id);
  for (const hero of allHeroes) {
    if (String(hero.id) === selectedId) continue;
    const result = pairScore(selected, hero);
    if (result.score > 0) beats.push({ hero, strength: result.score });
    else if (result.score < 0) loses.push({ hero, strength: -result.score });
  }
  const byStrength = (a: RelationRow, b: RelationRow) => b.strength - a.strength;
  beats.sort(byStrength);
  loses.sort(byStrength);
  return { beats, loses };
}

/** شراكة مسجّلة بين بطلين (partnerHeroIds في اتجاه أو اتجاهين). */
export function partnerScore(a: Hero, b: Hero): number {
  const aId = String(a.id);
  const bId = String(b.id);
  const aPartners = idsOf(a.partnerHeroIds);
  const bPartners = idsOf(b.partnerHeroIds);
  if (aPartners.includes(bId) && bPartners.includes(aId)) return 2;
  if (aPartners.includes(bId) || bPartners.includes(aId)) return 1;
  return 0;
}

export interface PairEdge {
  mine: Hero;
  enemy: Hero;
  score: number;
}

export interface TeamVerdict {
  myRelation: number;
  enemyRelation: number;
  mySynergy: number;
  enemySynergy: number;
  myTotal: number;
  enemyTotal: number;
  /** myTotal − enemyTotal. */
  gap: number;
  favoured: "mine" | "enemy" | "even";
  /** الأزواج اللي بيفرّقوا، الأقوى الأول، في اتجاه الطرف المرجّح. */
  edges: PairEdge[];
  /** كام زوج شركاء مسجّل جوه كل فريق. */
  myPartnerPairs: number;
  enemyPartnerPairs: number;
  contradictions: number;
  /** كام بطل من التشكيلة التانية عنده أي علاقة مسجّلة (٠..١٠). */
  relationCoverage: number;
}

export function teamVerdict(mine: Hero[], enemy: Hero[]): TeamVerdict {
  let myRelation = 0;
  let enemyRelation = 0;
  let contradictions = 0;
  let relationCoverage = 0;
  const edges: PairEdge[] = [];

  for (const a of mine) {
    for (const b of enemy) {
      const forward = pairScore(a, b);
      const backward = pairScore(b, a);
      myRelation += forward.score;
      enemyRelation += backward.score;
      if (forward.contradiction || backward.contradiction) contradictions += 1;
      if (forward.evidence > 0 || backward.evidence > 0) relationCoverage += 1;
      if (forward.score !== 0) edges.push({ mine: a, enemy: b, score: forward.score });
    }
  }

  const partnerPairs = (team: Hero[]) => {
    let pairs = 0;
    let synergy = 0;
    for (let i = 0; i < team.length; i += 1) {
      for (let j = i + 1; j < team.length; j += 1) {
        const value = partnerScore(team[i], team[j]);
        if (value > 0) {
          pairs += 1;
          synergy += value;
        }
      }
    }
    return { pairs, synergy };
  };

  const minePartners = partnerPairs(mine);
  const enemyPartners = partnerPairs(enemy);

  const myTotal = myRelation + minePartners.synergy;
  const enemyTotal = enemyRelation + enemyPartners.synergy;
  const gap = myTotal - enemyTotal;

  const sorted = edges.sort((x, y) => {
    if (Math.abs(y.score) !== Math.abs(x.score)) return Math.abs(y.score) - Math.abs(x.score);
    return y.score - x.score;
  });

  return {
    myRelation,
    enemyRelation,
    mySynergy: minePartners.synergy,
    enemySynergy: enemyPartners.synergy,
    myTotal,
    enemyTotal,
    gap,
    favoured: gap > 0 ? "mine" : gap < 0 ? "enemy" : "even",
    edges: sorted,
    myPartnerPairs: minePartners.pairs,
    enemyPartnerPairs: enemyPartners.pairs,
    contradictions,
    relationCoverage,
  };
}
