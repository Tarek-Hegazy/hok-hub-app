// supabase/functions/live-tournament-push/index.ts
//
// إشعار «البطولة المباشرة» لكل المستخدمين.
//
// إزاي بيشتغل: pg_cron بينده الدالة كل ٥ دقايق (نفس نمط daily-push). الدالة
// بتقرأ صف live_tournament الوحيد اللي بيكتبه live_poll_collect:
// - لو مفيش بث شغال → مفيش إرسال.
// - لو البث اتشتغل قبل كده لنفس الـvideo_id → مفيش إرسال تاني (notified_video_id).
// - لو ده بث جديد → إشعار واحد لكل الأجهزة اللي مفعّلة توجل «البطولات والبث المباشر».
//
// النشر: supabase functions deploy live-tournament-push

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const NOTIFICATION_IMAGE_URL = "https://hok-hub-app.vercel.app/logo.png";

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
    .select("is_live, video_id, title, tournament_name, notified_video_id")
    .eq("id", 1)
    .maybeSingle();

  if (rowError) return json({ error: rowError.message }, 500);
  if (!row?.is_live || !row.video_id) return json({ skipped: "not_live" });
  if (row.notified_video_id === row.video_id) return json({ skipped: "already_notified" });

  const tournament = (row.tournament_name ?? "").trim();
  const title = "بطولة مباشرة الآن 🏆";
  const body = tournament
    ? `بث مباشر لـ${tournament} — ادخل شوف`
    : (row.title ?? "").trim() || "البث شغال دلوقتي — ادخل شوف";

  const { data: tokens, error: tokenError } = await admin
    .from("device_tokens")
    .select("user_id,token")
    .limit(10000);
  if (tokenError) return json({ error: tokenError.message }, 500);

  const rows = tokens ?? [];
  const userIds = [...new Set(rows.map((r: Record<string, unknown>) => String(r.user_id)))];

  // التوجل اللي بيحكم: «البطولات والبث المباشر» في مجموعة المجتمع.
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

  const targets = rows
    .filter((r: Record<string, unknown>) => !muted.has(String(r.user_id)))
    .map((r: Record<string, unknown>) => String(r.token));

  let sent = 0;
  let failed = 0;
  const CHUNK = 100;
  for (let i = 0; i < targets.length; i += CHUNK) {
    const batch = targets.slice(i, i + CHUNK).map((to) => ({
      to,
      title,
      body,
      sound: "default",
      data: { type: "tournaments", deeplink: "LiveTournament" },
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

  // بنسجّل الفيديو ده كـ«اتبلّغ» حتى لو الإرسال فشل جزئيًا، عشان مايبعتش
  // نفس الإشعار كل ٥ دقايق طول البث.
  await admin
    .from("live_tournament")
    .update({ notified_video_id: row.video_id })
    .eq("id", 1);

  return json({ sent, failed, video_id: row.video_id });
});
