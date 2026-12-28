import { supabase } from "../lib/supabaseClient";

export const TEAM_ROLES = [
  { key: "tank", label: "مدرّع" },
  { key: "fighter", label: "مقاتل" },
  { key: "assassin", label: "قاتل" },
  { key: "mage", label: "ساحر" },
  { key: "marksman", label: "قناص" },
  { key: "support", label: "داعم" },
] as const;

export const TEAM_TAG_MIN = 2;
export const TEAM_TAG_MAX = 4;
// التاج: حروف عربية أو إنجليزية أو أرقام، من 2 لـ 4 حروف.
const TEAM_TAG_PATTERN = /^[A-Za-z0-9\u0621-\u064A]{2,4}$/;

export function normalizeTeamTag(input: string): string {
  const raw = String(input ?? "")
    .replace(/\s+/g, "")
    .trim();
  return /^[A-Za-z0-9]+$/.test(raw) ? raw.toUpperCase() : raw;
}

/**
 * The tag a team gets when the leader leaves the field empty: the first four
 * characters of the team name, whatever script it is written in. Team names
 * are at least three characters, so the result always satisfies the 2-4 rule.
 */
export function deriveTeamTag(name: string): string {
  return normalizeTeamTag(name).slice(0, TEAM_TAG_MAX);
}

// بيرجع نص الخطأ أو null لو التاج سليم.
export function validateTeamTag(input: string): string | null {
  const value = normalizeTeamTag(input);
  if (!value) return null;
  if (value.length < TEAM_TAG_MIN) return `التاج لازم يكون ${TEAM_TAG_MIN} حروف على الأقل`;
  if (value.length > TEAM_TAG_MAX) return `التاج لازم يكون ${TEAM_TAG_MAX} حروف على الأكثر`;
  if (!TEAM_TAG_PATTERN.test(value)) return "يقبل التاج حروفًا وأرقامًا فقط";
  return null;
}

export const roleLabel = (key: string) => TEAM_ROLES.find((r) => r.key === key)?.label ?? key;

export interface Team {
  id: string;
  leader_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  required_rank_id: string | null;
  needed_roles: string[];
  join_question?: string | null;
  country: string | null;
  tag: string | null;
  created_at: string;
  member_count: number;
  leader_username?: string | null;
  leader_avatar_url?: string | null;
  leader_account_type?: string | null;
}

export interface TeamMember {
  team_id: string;
  user_id: string;
  role: "leader" | "member";
  username?: string | null;
  avatar_url?: string | null;
  account_type?: string | null;
}

// صفوف الاستعلامات جاية من سوبابيز من غير types مولّدة، فبنوصّفها هنا مرة
// واحدة بدل ما نستخدم any في كل map/forEach.
type TeamRow = Omit<Team, "member_count" | "needed_roles"> & { needed_roles?: string[] | null };
type TeamMemberRow = { team_id: string; user_id: string; role: "leader" | "member" };
type AuthorRow = {
  id: string;
  username: string | null;
  avatar_url: string | null;
  account_type: string | null;
};

export async function fetchTeams(): Promise<Team[]> {
  const [{ data: teams, error }, { data: members }] = await Promise.all([
    supabase.from("teams").select("*").order("created_at", { ascending: false }),
    supabase.from("team_members").select("team_id, user_id, role"),
  ]);
  if (error) throw error;
  const counts = new Map<string, number>();
  const memberRows = (members ?? []) as TeamMemberRow[];
  memberRows.forEach((m) => counts.set(m.team_id, (counts.get(m.team_id) ?? 0) + 1));
  const teamRows = (teams ?? []) as TeamRow[];
  const leaderIds = teamRows.map((t) => t.leader_id);
  const { data: authors } = leaderIds.length
    ? await supabase
        .from("community_author_profiles")
        .select("id, username, avatar_url, account_type")
        .in("id", leaderIds)
    : { data: [] as AuthorRow[] };
  const byId = new Map(((authors ?? []) as AuthorRow[]).map((a) => [a.id, a]));
  return teamRows.map((t) => ({
    ...t,
    needed_roles: t.needed_roles ?? [],
    member_count: counts.get(t.id) ?? 0,
    leader_username: byId.get(t.leader_id)?.username ?? null,
    leader_avatar_url: byId.get(t.leader_id)?.avatar_url ?? null,
    leader_account_type: byId.get(t.leader_id)?.account_type ?? null,
  }));
}

export async function fetchMyTeamId(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from("team_members")
    .select("team_id")
    .eq("user_id", userId)
    .maybeSingle();
  return data?.team_id ?? null;
}

export async function fetchTeamMembers(teamId: string): Promise<TeamMember[]> {
  const { data, error } = await supabase
    .from("team_members")
    .select("team_id, user_id, role")
    .eq("team_id", teamId);
  if (error) throw error;
  const memberRows = (data ?? []) as TeamMemberRow[];
  const ids = memberRows.map((m) => m.user_id);
  const { data: authors } = ids.length
    ? await supabase
        .from("community_author_profiles")
        .select("id, username, avatar_url, account_type")
        .in("id", ids)
    : { data: [] as AuthorRow[] };
  const byId = new Map(((authors ?? []) as AuthorRow[]).map((a) => [a.id, a]));
  return memberRows.map((m) => ({
    ...m,
    username: byId.get(m.user_id)?.username ?? null,
    avatar_url: byId.get(m.user_id)?.avatar_url ?? null,
    account_type: byId.get(m.user_id)?.account_type ?? null,
  }));
}

// الدولة والتاج بيتحفظوا مباشرة على صف الفريق بعد ما الـ RPC يخلص،
// لأن create_team / update_team مش بيعرفوا الحقول الجديدة.
export async function updateTeamCountryAndTag(
  teamId: string,
  values: { country: string | null; tag: string | null },
): Promise<void> {
  const { error } = await supabase
    .from("teams")
    .update({ country: values.country, tag: values.tag })
    .eq("id", teamId);
  if (error) throw error;
}

export async function findMyTeamIdForLeader(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from("teams")
    .select("id")
    .eq("leader_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as { id?: string } | null)?.id ?? null;
}

// خريطة user_id -> تاج الفريق، للاستخدام في الشات والأحداث.
export async function fetchTeamTagsByUser(): Promise<Record<string, string>> {
  const [{ data: teams }, { data: members }] = await Promise.all([
    supabase.from("teams").select("id, tag").not("tag", "is", null),
    supabase.from("team_members").select("team_id, user_id"),
  ]);
  const tagByTeam = new Map<string, string>();
  ((teams ?? []) as { id: string; tag: string | null }[]).forEach((team) => {
    const tag = String(team.tag ?? "").trim();
    if (tag) tagByTeam.set(String(team.id), tag);
  });
  const result: Record<string, string> = {};
  ((members ?? []) as TeamMemberRow[]).forEach((member) => {
    const tag = tagByTeam.get(String(member.team_id));
    if (tag) result[String(member.user_id)] = tag;
  });
  return result;
}

// تاج فريق لاعب واحد، لعرضه في الملف الشخصي العام.
export async function fetchTeamTagForUser(userId: string): Promise<string | null> {
  if (!userId) return null;
  try {
    const { data: membership } = await supabase
      .from("team_members")
      .select("team_id")
      .eq("user_id", userId)
      .maybeSingle();
    const teamId = (membership as { team_id?: string } | null)?.team_id;
    if (!teamId) return null;
    const { data: team } = await supabase
      .from("teams")
      .select("tag")
      .eq("id", teamId)
      .maybeSingle();
    const tag = String((team as { tag?: string | null } | null)?.tag ?? "").trim();
    return tag || null;
  } catch {
    return null;
  }
}

/**
 * هل التاج متاح؟ السيرفر هو المرجع (قيد unique هناك)، والدالة دي بتتجاهل
 * فريق المستخدم نفسه وقت التعديل.
 */
export async function isTeamTagAvailable(
  tag: string,
  teamId?: string | null,
): Promise<boolean | null> {
  const value = normalizeTeamTag(tag);
  if (!value || validateTeamTag(value)) return null;
  const { data, error } = await supabase.rpc("team_tag_available", {
    p_tag: value,
    p_team_id: teamId ?? null,
  });
  if (error) return null;
  return data === true;
}
