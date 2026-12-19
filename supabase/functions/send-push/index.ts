// supabase/functions/send-push/index.ts
//
// إرسال إشعار جماعي من لوحة الأدمن.
//
// الأمان:
// - الهوية من الـJWT بتاع المستخدم (مش من البادي)، وبنتحقق إن الحساب أدمن
//   من جدول profiles.
// - الإرسال بيتم بمفتاح service role، فمحدش غير الفنكشن ده يقدر يقرأ توكنات
//   الأجهزة.
// - مفاتيح FCM V1 مش هنا: مرفوعة على EAS كـFCM V1 credentials، وبنبعت من
//   خلال Expo Push API اللي بيتكلم مع FCM نيابة عننا. يعني مفيش أي سر في
//   الريبو ولا في العميل.
//
// النشر: supabase functions deploy send-push

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

// نفس مفاتيح التفضيلات اللي في التطبيق (src/lib/notificationPrefs.ts).
const KIND_TO_COLUMN: Record<string, string> = {
  teamMessages: "team_messages",
  teamRequests: "team_requests",
  events: "events",
  codes: "codes",
  dailyPoints: "daily_points",
};

const isExpoToken = (token: string) =>
  /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token) || /^[A-Za-z0-9_-]{20,}$/.test(token);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "missing_token" }, 401);

  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  const caller = userData?.user;
  if (userError || !caller) return json({ error: "invalid_token" }, 401);

  const admin = createClient(url, service);

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("account_type")
    .eq("id", caller.id)
    .maybeSingle();
  if (profileError) return json({ error: "profile_lookup_failed" }, 500);
  if (profile?.account_type !== "ADMIN") return json({ error: "not_admin" }, 403);

  let payload: { title?: string; body?: string; deeplink?: string; kind?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  const title = (payload.title ?? "").trim();
  const body = (payload.body ?? "").trim();
  const deeplink = (payload.deeplink ?? "").trim() || null;
  const kind = payload.kind && KIND_TO_COLUMN[payload.kind] ? payload.kind : "events";

  if (!title || !body) return json({ error: "title_and_body_required" }, 400);

  // 1) توكنات الأجهزة مع تفضيلات أصحابها. اللي ملهوش صف تفضيلات بيبقى مفعّل.
  const { data: tokens, error: tokensError } = await admin
    .from("device_tokens")
    .select("user_id, token, notification_prefs(team_messages, team_requests, events, codes, daily_points)")
    .limit(10000);
  if (tokensError) return json({ error: "tokens_lookup_failed", detail: tokensError.message }, 500);

  const column = KIND_TO_COLUMN[kind];
  const targets = (tokens ?? []).filter((row: Record<string, unknown>) => {
    const prefs = row.notification_prefs as Record<string, boolean> | null;
    if (!prefs) return true;
    return prefs[column] !== false;
  });

  const validTokens = targets
    .map((row: Record<string, unknown>) => String(row.token))
    .filter(isExpoToken);

  if (validTokens.length === 0) {
    const { data: record } = await admin
      .from("push_broadcasts")
      .insert({ title, body, deeplink, kind, created_by: caller.id, sent_count: 0, failed_count: 0 })
      .select("id")
      .maybeSingle();
    return json({ ok: true, sent: 0, failed: 0, targeted: 0, broadcastId: record?.id ?? null });
  }

  // 2) الإرسال على دفعات. Expo Push API بيرجع حالة كل رسالة.
  let sent = 0;
  let failed = 0;
  const CHUNK = 100;
  for (let i = 0; i < validTokens.length; i += CHUNK) {
    const batch = validTokens.slice(i, i + CHUNK).map((to: string) => ({
      to,
      title,
      body,
      sound: "default",
      data: { type: kind, deeplink: deeplink ?? undefined },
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

  const { data: record } = await admin
    .from("push_broadcasts")
    .insert({
      title,
      body,
      deeplink,
      kind,
      created_by: caller.id,
      sent_count: sent,
      failed_count: failed,
    })
    .select("id")
    .maybeSingle();

  return json({
    ok: true,
    sent,
    failed,
    targeted: validTokens.length,
    skipped: (tokens ?? []).length - validTokens.length,
    broadcastId: record?.id ?? null,
  });
});
