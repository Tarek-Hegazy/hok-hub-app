import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const NOTIFICATION_IMAGE_URL = "https://hok-hub-app.vercel.app/logo.png";
const MAX_LIVE_TOURNAMENT_MS = 24 * 60 * 60 * 1000;

type Phase = "upcoming" | "live";
type TournamentRow = {
  video_id: string | null;
  title: string | null;
  tournament_name: string | null;
  scheduled_start_at: string | null;
  ended_at: string | null;
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

function getPhase(row: TournamentRow, nowMs = Date.now()): Phase | "ended" | null {
  const startMs = row.scheduled_start_at ? Date.parse(row.scheduled_start_at) : NaN;
  if (!Number.isFinite(startMs)) return null;
  if (nowMs < startMs) return "upcoming";

  const reportedEndMs = row.ended_at ? Date.parse(row.ended_at) : NaN;
  const endMs = Number.isFinite(reportedEndMs) && reportedEndMs > startMs
    ? reportedEndMs
    : startMs + MAX_LIVE_TOURNAMENT_MS;
  return nowMs < endMs ? "live" : "ended";
}

function formatCountdown(startAt: string, nowMs = Date.now()): string {
  const startMs = Date.parse(startAt);
  if (!Number.isFinite(startMs)) return "";
  const hoursLeft = Math.max(1, Math.ceil((startMs - nowMs) / (60 * 60 * 1000)));
  const days = Math.floor(hoursLeft / 24);
  const hours = hoursLeft % 24;
  if (days > 0 && hours > 0) return `${days} يوم و${hours} ساعة`;
  if (days > 0) return `${days} يوم`;
  return `${hoursLeft} ساعة`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const expected = Deno.env.get("LIVE_PUSH_SECRET") ?? "";
  const given = req.headers.get("x-cron-secret") ?? "";
  if (expected && given !== expected) return json({ error: "forbidden" }, 403);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: row, error: rowError } = await admin
    .from("live_tournament")
    .select("video_id, title, tournament_name, scheduled_start_at, ended_at")
    .eq("id", 1)
    .maybeSingle();

  if (rowError) return json({ error: rowError.message }, 500);
  if (!row?.video_id) return json({ skipped: "no_event" });

  const phase = getPhase(row as TournamentRow);
  if (!phase) return json({ skipped: "missing_start_time" });
  if (phase === "ended") return json({ skipped: "ended" });

  const tournament = (row.tournament_name ?? "").trim() || (row.title ?? "").trim() || "بطولة Honor of Kings";
  const upcoming = phase === "upcoming";
  const title = upcoming ? "بطولة قريبًا 🏆" : "بدأ البث 🏆";
  const body = upcoming
    ? `${tournament} — هيبدأ بعد ${formatCountdown(row.scheduled_start_at)}`
    : `بدأ بث ${tournament} — ادخل شوف`;

  const { data: tokens, error: tokenError } = await admin
    .from("device_tokens")
    .select("user_id,token")
    .limit(10000);
  if (tokenError) return json({ error: tokenError.message }, 500);

  const rows = tokens ?? [];
  const userIds = [...new Set(rows.map((r: Record<string, unknown>) => String(r.user_id)))];
  const muted = new Set<string>();
  for (let i = 0; i < userIds.length; i += 200) {
    const { data: prefRows } = await admin
      .from("notification_prefs")
      .select("user_id, tournaments")
      .in("user_id", userIds.slice(i, i + 200));
    (prefRows ?? []).forEach((p: Record<string, unknown>) => {
      if (p.tournaments === false) muted.add(String(p.user_id));
    });
  }

  const targets = [...new Set(rows
    .filter((r: Record<string, unknown>) => !muted.has(String(r.user_id)))
    .map((r: Record<string, unknown>) => String(r.token)))];
  if (targets.length === 0) return json({ skipped: "no_targets", phase });

  // The unique (video_id, phase) row is an atomic, persistent claim. Only the
  // invocation that inserts it sends. sent_at is set only after Expo accepts
  // at least one ticket; a total send failure deletes the claim for retry.
  const { data: claimed, error: claimError } = await admin.rpc("claim_live_tournament_push", {
    p_video_id: row.video_id,
    p_phase: phase,
  });
  if (claimError) return json({ error: claimError.message }, 500);
  if (!claimed) return json({ skipped: "already_claimed", phase, video_id: row.video_id });

  let sent = 0;
  let failed = 0;
  const CHUNK = 100;
  for (let i = 0; i < targets.length; i += CHUNK) {
    const batch = targets.slice(i, i + CHUNK).map((to) => ({
      to,
      title,
      body,
      sound: "default",
      data: { type: "tournaments", phase, deeplink: "LiveTournament" },
      richContent: { image: NOTIFICATION_IMAGE_URL },
    }));
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(batch),
      });
      const result = await response.json().catch(() => null);
      const tickets: Array<{ status?: string }> = result?.data ?? [];
      if (!response.ok || tickets.length === 0) {
        failed += batch.length;
        continue;
      }
      tickets.forEach((ticket) => {
        if (ticket?.status === "ok") sent += 1;
        else failed += 1;
      });
    } catch {
      failed += batch.length;
    }
  }

  const { error: finishError } = await admin.rpc("complete_live_tournament_push", {
    p_video_id: row.video_id,
    p_phase: phase,
    p_succeeded: sent > 0,
  });
  if (finishError) return json({ error: finishError.message, sent, failed }, 500);

  return json({ sent, failed, phase, video_id: row.video_id });
});
