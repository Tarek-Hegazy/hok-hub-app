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

/**
 * كاش قصير في الذاكرة: الصفحة الرئيسية وإشعار البطولة بيسألوا عن نفس الصف في
 * نفس الفتحة، وكان بيطلع طلبين متطابقين. دلوقتي الطلب الواحد بيخدم الاتنين
 * لمدة دقيقة.
 */
const READ_TTL_MS = 60 * 1000;
let cachedRead: { at: number; row: LiveTournament | null } | null = null;
/** الطلب الجاري نفسه: الصفحة الرئيسية والإشعار بيسألوا في نفس اللحظة. */
let inflightRead: Promise<{ row: LiveTournament | null; error: string | null }> | null = null;

async function readOnce(): Promise<{ row: LiveTournament | null; error: string | null }> {
  const { data, error } = await supabase
    .from("live_tournament")
    .select(SELECT)
    .eq("id", 1)
    .maybeSingle();
  if (error) return { row: null, error: error.message };

  const raw = data as LiveTournament | null;
  const row = raw && raw.video_id && raw.scheduled_start_at ? raw : null;
  cachedRead = { at: Date.now(), row };
  return { row, error: null };
}

async function readTournament(): Promise<{ row: LiveTournament | null; error: string | null }> {
  if (cachedRead && Date.now() - cachedRead.at < READ_TTL_MS) {
    return { row: cachedRead.row, error: null };
  }
  if (inflightRead) return inflightRead;
  inflightRead = readOnce().finally(() => {
    inflightRead = null;
  });
  return inflightRead;
}

/** Returns the current upcoming or live event for the home card. */
export async function fetchLiveTournament(): Promise<LiveTournament | null> {
  try {
    const { row } = await readTournament();
    if (!row || getLiveTournamentState(row) === "ended") return null;
    return row;
  } catch {
    return null;
  }
}

/** Same query, but throws on read errors and retains ended events for details. */
export async function fetchLiveTournamentStrict(): Promise<LiveTournament | null> {
  const { row, error } = await readTournament();
  if (error) throw new Error(error);
  return row;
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
