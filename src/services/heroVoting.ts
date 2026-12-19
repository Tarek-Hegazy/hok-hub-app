import { supabase } from "../lib/supabaseClient";
import { Hero } from "../store/slices/heroesSlice";
import { getRoleLabels } from "../components/heroes/heroData";

export const HERO_VOTE_ROLES = [
  { key: "tank", label: "مدافع", title: "أفضل مدافع" },
  { key: "mage", label: "ساحر", title: "أفضل ساحر" },
  { key: "fighter", label: "مقاتل", title: "أفضل مقاتل" },
  { key: "marksman", label: "قناص", title: "أفضل قناص" },
  { key: "support", label: "داعم", title: "أفضل داعم" },
  { key: "assassin", label: "قاتل", title: "أفضل قاتل" },
] as const;

export type HeroVoteRoleKey = (typeof HERO_VOTE_ROLES)[number]["key"];

const ROLE_ALIASES: Record<string, HeroVoteRoleKey> = {
  tank: "tank",
  defender: "tank",
  مدافع: "tank",
  مدرع: "tank",
  مدرّع: "tank",
  mage: "mage",
  ساحر: "mage",
  fighter: "fighter",
  مقاتل: "fighter",
  marksman: "marksman",
  قناص: "marksman",
  رامي: "marksman",
  support: "support",
  داعم: "support",
  دعم: "support",
  assassin: "assassin",
  قاتل: "assassin",
};

export function normalizeHeroVoteRoleKey(value: unknown): HeroVoteRoleKey | null {
  if (typeof value !== "string") return null;
  return ROLE_ALIASES[value.trim().toLocaleLowerCase()] ?? null;
}

export function getPrimaryHeroVoteRole(hero: Hero): HeroVoteRoleKey | null {
  const role = getRoleLabels(hero.role)[0];
  return normalizeHeroVoteRoleKey(role?.en || role?.ar);
}

export interface HeroVote {
  role_key: HeroVoteRoleKey;
  hero_id: string;
}

export interface CastHeroVoteResult {
  ok: boolean;
  code: string;
  role_key: string | null;
  hero_id: string | null;
  message: string;
}

export function parseCastHeroVoteResult(data: unknown): CastHeroVoteResult | null {
  const value = Array.isArray(data) ? data[0] : data;
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  return {
    ok: result.ok === true,
    code: typeof result.code === "string" ? result.code : "",
    role_key: typeof result.role_key === "string" ? result.role_key : null,
    hero_id: result.hero_id == null ? null : String(result.hero_id),
    message: typeof result.message === "string" ? result.message : "",
  };
}

export async function fetchMyHeroVotes(userId: string): Promise<HeroVote[]> {
  const { data, error } = await supabase
    .from("hero_votes")
    .select("role_key, hero_id")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).flatMap((row) => {
    const roleKey = normalizeHeroVoteRoleKey(row.role_key);
    return roleKey ? [{ role_key: roleKey, hero_id: String(row.hero_id) }] : [];
  });
}

export async function castHeroVote(heroId: string, confirmSwitch: boolean) {
  return supabase.rpc("cast_hero_vote", {
    p_hero_id: heroId,
    p_confirm_switch: confirmSwitch,
  });
}
