export type LiveTournamentState = "upcoming" | "live" | "ended";

export interface LiveTournamentTimestamps {
  scheduled_start_at: string | null;
  ended_at: string | null;
}

// The upstream video page usually has no end timestamp. Treating a scheduled
// broadcast as live for at most 24 hours prevents a stale event staying live
// forever. A real end timestamp always takes precedence when present.
export const LIVE_TOURNAMENT_MAX_LIVE_MS = 24 * 60 * 60 * 1000;

export function getLiveTournamentState(
  event: LiveTournamentTimestamps,
  nowMs = Date.now(),
): LiveTournamentState | null {
  const startMs = event.scheduled_start_at ? Date.parse(event.scheduled_start_at) : NaN;
  if (!Number.isFinite(startMs)) return null;

  const reportedEndMs = event.ended_at ? Date.parse(event.ended_at) : NaN;
  const endMs =
    Number.isFinite(reportedEndMs) && reportedEndMs > startMs
      ? reportedEndMs
      : startMs + LIVE_TOURNAMENT_MAX_LIVE_MS;

  if (nowMs < startMs) return "upcoming";
  if (nowMs < endMs) return "live";
  return "ended";
}

export function formatTimeUntilStart(startAt: string, nowMs = Date.now()): string {
  const startMs = Date.parse(startAt);
  if (!Number.isFinite(startMs)) return "";
  const hoursLeft = Math.max(1, Math.ceil((startMs - nowMs) / (60 * 60 * 1000)));
  const days = Math.floor(hoursLeft / 24);
  const hours = hoursLeft % 24;

  if (days > 0 && hours > 0) return `بعد ${days} يوم و${hours} ساعة`;
  if (days > 0) return `بعد ${days} يوم`;
  return `بعد ${hoursLeft} ساعة`;
}
