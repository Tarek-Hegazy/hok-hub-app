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
import { supabase } from "./supabaseClient";
import { localizedText } from "../components/heroes/heroData";

/** الخمس مسارات زي ما هي مكتوبة في الداتا بالحرف. */
export const COUNTER_LANES = [
  { key: "مسار الاشتباك", label: "كلاش لين", icon: "flash-outline" as const },
  { key: "قتال الأدغال", label: "أدغال", icon: "leaf-outline" as const },
  { key: "المسار الأوسط", label: "وسط", icon: "sparkles-outline" as const },
  { key: "مسار الحصاد", label: "حصاد", icon: "locate-outline" as const },
  { key: "تجوّل", label: "روام/داعم", icon: "shield-checkmark-outline" as const },
];

export const COUNTER_LANE_KEYS = COUNTER_LANES.map((lane) => lane.key);

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/** أرقام عربية-هندية: التطبيق كله بيكتب ٣/٥ مش 3/5. */
export function arabicDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]);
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
  "id,lane,name,role,image_url,full_image_url,goodAgainstHeroIds,weakAgainstHeroIds";

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

export async function fetchMatchupHeroes(): Promise<Hero[]> {
  const { data, error } = await supabase
    .from("heroes")
    .select(MATCHUP_COLUMNS)
    .order("id", { ascending: true });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as Record<string, unknown>[]).map((row) => {
    const hero = { ...row, id: String(row.id) } as unknown as Hero;
    hero.goodAgainstHeroIds = idsOf(parseMaybeJson(row.goodAgainstHeroIds));
    hero.weakAgainstHeroIds = idsOf(parseMaybeJson(row.weakAgainstHeroIds));
    return hero;
  });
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

/** أحسن بطل في كل مسار. */
export function bestPerLane(
  rows: MatchupRow[],
): Array<{ laneKey: string; row: MatchupRow | null }> {
  return COUNTER_LANES.map((lane) => {
    const candidates = rows
      .filter((row) => row.score > 0 && heroLane(row.hero) === lane.key)
      .sort((a, b) => {
        if (b.evidence !== a.evidence) return b.evidence - a.evidence;
        if (b.score !== a.score) return b.score - a.score;
        return a.loses.length - b.loses.length;
      });
    return { laneKey: lane.key, row: candidates[0] ?? null };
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
