import { supabase } from "../lib/supabaseClient";
import { toLatinDigits } from "../lib/format";
import { getLiveTournamentState } from "./liveTournamentState";

export interface LiveTournament {
  id?: string;
  is_live: boolean;
  video_id: string | null;
  title: string | null;
  tournament_name: string | null;
  scheduled_start_at: string | null;
  ended_at: string | null;
  last_checked_at: string | null;
}

const SELECT =
  "id,is_live,video_id,title,tournament_name,scheduled_start_at,ended_at,last_checked_at";

async function readTournament(): Promise<LiveTournament | null> {
  const { data, error } = await supabase
    .from("live_tournament")
    .select(SELECT)
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return null;

  const row = data as LiveTournament;
  if (!row.video_id || !row.scheduled_start_at) return null;
  return row;
}

/** Returns the current upcoming or live event for the home card. */
export async function fetchLiveTournament(): Promise<LiveTournament | null> {
  try {
    const row = await readTournament();
    if (!row || getLiveTournamentState(row) === "ended") return null;
    return row;
  } catch {
    return null;
  }
}

/** Same query, but throws on read errors and retains ended events for details. */
export async function fetchLiveTournamentStrict(): Promise<LiveTournament | null> {
  const { data, error } = await supabase
    .from("live_tournament")
    .select(SELECT)
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const row = data as LiveTournament;
  return row.video_id && row.scheduled_start_at ? row : null;
}

export function formatEventTime(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return toLatinDigits(
    date.toLocaleString("ar-EG", {
      day: "numeric",
      month: "long",
      hour: "numeric",
      minute: "2-digit",
    }),
  );
}
