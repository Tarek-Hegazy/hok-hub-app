// supabase/functions/team-message-push/index.ts
//
// إشعار رسالة فريق: بيتبعت من تريجر على team_messages (عبر pg_net) لكل أعضاء
// الفريق ما عدا اللي كتب الرسالة. الإشعار فيه اسم الفريق، واسم اللي كتب، ونص
// الرسالة، والضغط عليه بيفتح شات الفريق (deeplink: team/<id>).
//
// الأمان: نفس أسلوب daily-push — البوابة بتتحقق من الـJWT، والدالة بتتأكد من
// هيدر x-cron-secret.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const LOGO_URL = "https://hok-hub-app.vercel.app/logo.png";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const isExpoToken = (token: string) =>
  /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token) || /^[A-Za-z0-9_-]{20,}$/.test(token);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const secret = Deno.env.get("DAILY_PUSH_SECRET") ?? "";
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return json({ error: "forbidden" }, 403);
  }

  let payload: { messageId?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  const messageId = (payload.messageId ?? "").trim();
  if (!messageId) return json({ error: "message_id_required" }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const { data: message } = await admin
    .from("team_messages")
    .select("id,team_id,sender_id,message,created_at")
    .eq("id", messageId)
    .maybeSingle();
  if (!message) return json({ error: "message_not_found" }, 404);

  // المستلمون من دالة السيرفر: بتستبعد كاتب الرسالة وكمان أي عضو حاظر الكاتب،
  // فالإشعار مايتجهزش أصلًا لحد حاظره (مش يتبعت ويتشال).
  const [{ data: team }, { data: sender }, { data: recipientsRows }] = await Promise.all([
    admin.from("teams").select("id,name,image_url").eq("id", message.team_id).maybeSingle(),
    admin.from("profiles").select("id,username,avatar_url").eq("id", message.sender_id).maybeSingle(),
    admin.rpc("team_push_recipients", { p_team_id: message.team_id, p_sender: message.sender_id }),
  ]);

  const recipients = ((recipientsRows ?? []) as Array<Record<string, unknown>>)
    .map((row) => String(row.user_id ?? ""))
    .filter((id) => id && id !== String(message.sender_id));
  if (!recipients.length) return json({ ok: true, skipped: "no_recipients" });

  const { data: tokens } = await admin
    .from("device_tokens")
    .select("user_id,token")
    .in("user_id", recipients)
    .limit(5000);

  const valid = (tokens ?? [])
    .map((row: Record<string, unknown>) => String(row.token ?? ""))
    .filter(isExpoToken);
  if (!valid.length) return json({ ok: true, skipped: "no_tokens" });

  // اللي قافل إشعارات رسايل الفريق مش هيوصله (نفس تفضيلات التطبيق).
  const { data: prefRows } = await admin
    .from("notification_prefs")
    .select("user_id, team_messages")
    .in("user_id", recipients);
  const muted = new Set(
    (prefRows ?? [])
      .filter((row: Record<string, unknown>) => row.team_messages === false)
      .map((row: Record<string, unknown>) => String(row.user_id)),
  );
  const allowed = (tokens ?? []).filter(
    (row: Record<string, unknown>) => !muted.has(String(row.user_id)),
  );
  const targets = allowed.map((row: Record<string, unknown>) => String(row.token ?? "")).filter(isExpoToken);
  if (!targets.length) return json({ ok: true, skipped: "all_muted" });

  const teamName = (team?.name ?? "فريقك") as string;
  const senderName = (sender?.username ?? "عضو") as string;
  const text = String(message.message ?? "").trim();
  const body = text.length > 140 ? `${text.slice(0, 137)}…` : text;

  const messages = targets.map((to) => ({
    to,
    title: `${teamName} · ${senderName}`,
    body: body || "رسالة جديدة في الفريق",
    sound: "default",
    data: { type: "teamMessages", deeplink: `team/${message.team_id}` },
    richContent: { image: (team?.image_url as string) || LOGO_URL },
  }));

  let sent = 0;
  let failed = 0;
  const CHUNK = 100;
  for (let i = 0; i < messages.length; i += CHUNK) {
    const batch = messages.slice(i, i + CHUNK);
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

  return json({ ok: true, sent, failed, targeted: targets.length });
});
