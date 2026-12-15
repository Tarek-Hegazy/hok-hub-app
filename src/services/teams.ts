import { supabase } from "../lib/supabaseClient";

export const TEAM_ROLES = [
  { key: "tank", label: "مدرّع" },
  { key: "fighter", label: "مقاتل" },
  { key: "assassin", label: "قاتل" },
  { key: "mage", label: "ساحر" },
  { key: "marksman", label: "قناص" },
  { key: "support", label: "داعم" },
] as const;

export const roleLabel = (key: string) =>
  TEAM_ROLES.find((r) => r.key === key)?.label ?? key;

export interface Team {
  id: string;
  leader_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  required_rank_id: string | null;
  needed_roles: string[];
  join_question?: string | null;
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

export async function fetchTeams(): Promise<Team[]> {
  const [{ data: teams, error }, { data: members }] = await Promise.all([
    supabase.from("teams").select("*").order("created_at", { ascending: false }),
    supabase.from("team_members").select("team_id, user_id, role"),
  ]);
  if (error) throw error;
  const counts = new Map<string, number>();
  (members ?? []).forEach((m: any) =>
    counts.set(m.team_id, (counts.get(m.team_id) ?? 0) + 1),
  );
  const leaderIds = (teams ?? []).map((t: any) => t.leader_id);
  const { data: authors } = leaderIds.length
    ? await supabase
        .from("community_author_profiles")
        .select("id, username, avatar_url, account_type")
        .in("id", leaderIds)
    : { data: [] as any[] };
  const byId = new Map((authors ?? []).map((a: any) => [a.id, a]));
  return (teams ?? []).map((t: any) => ({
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
  const ids = (data ?? []).map((m: any) => m.user_id);
  const { data: authors } = ids.length
    ? await supabase
        .from("community_author_profiles")
        .select("id, username, avatar_url, account_type")
        .in("id", ids)
    : { data: [] as any[] };
  const byId = new Map((authors ?? []).map((a: any) => [a.id, a]));
  return (data ?? []).map((m: any) => ({
    ...m,
    username: byId.get(m.user_id)?.username ?? null,
    avatar_url: byId.get(m.user_id)?.avatar_url ?? null,
    account_type: byId.get(m.user_id)?.account_type ?? null,
  }));
}
