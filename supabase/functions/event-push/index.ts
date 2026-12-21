// supabase/functions/event-push/index.ts
//
// إشعار حدث فوري (مش من الأدمن): بيتنادى من تريجر في الداتابيز عبر pg_net،
// زي «حد نزل عرض حساب للبيع». بيوصل لكل الأجهزة المسجلة كإشعار إداري
// (بيتخطى تفضيلات المستخدم زي أي إشعار إداري).
//
// الأمان: هيدر x-cron-secret لازم يطابق السر في إعدادات الدالة.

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

  let payload: {
    title?: string;
    body?: string;
    deeplink?: string;
    imageUrl?: string;
    kind?: string;
    /** لما تتبعت: الإشعار يروح للمستخدمين دول بس (رد على بوست، إلخ). */
    recipients?: string[];
  };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  const title = (payload.title ?? "").trim();
  const body = (payload.body ?? "").trim();
  if (!title || !body) return json({ error: "title_and_body_required" }, 400);
  const deeplink = (payload.deeplink ?? "").trim() || null;
  const rawImage = (payload.imageUrl ?? "").trim();
  const imageUrl = /^https?:\/\//i.test(rawImage) ? rawImage : LOGO_URL;

  const KIND_TO_COLUMN: Record<string, string> = {
    events: "events",
    tournaments: "tournaments",
    partners: "partners",
    heroes: "heroes",
    items: "items",
    emblems: "emblems",
    spells: "spells",
    teamMessages: "team_messages",
    teamRequests: "team_requests",
    codes: "codes",
  };
  const requestedKind = (payload.kind ?? "").trim();
  const kind = KIND_TO_COLUMN[requestedKind] ? requestedKind : "events";

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  // إشعار موجّه لناس بعينهم (زي صاحب البوست واللي ردوا قبله). لو القايمة
  // فاضية بعد استبعاد كاتب الرد، مفيش حد يتبعتله أصلًا.
  const recipientIds = Array.isArray(payload.recipients)
    ? [
        ...new Set(
          payload.recipients
            .map((id) => String(id ?? "").trim())
            .filter(Boolean),
        ),
      ]
    : null;
  if (recipientIds && recipientIds.length === 0) {
    return json({ ok: true, skipped: "no_targets", kind });
  }
  const recipientSet = recipientIds ? new Set(recipientIds) : null;

  const { data: allTokens } = await admin
    .from("device_tokens")
    .select("user_id,token")
    .limit(10000);
  // اللي حاظر صاحب الحدث مش هيوصله إشعار عنه خالص — الفلترة قبل الإرسال.
  const authorId = String((payload as { authorId?: string }).authorId ?? "").trim();
  let blockedByAuthor = new Set<string>();
  if (authorId) {
    const { data: blockedRows } = await admin
      .from("blocked_users")
      .select("blocker_id")
      .eq("blocked_id", authorId);
    blockedByAuthor = new Set(
      ((blockedRows ?? []) as Array<Record<string, unknown>>).map((row) => String(row.blocker_id ?? "")),
    );
  }

  const tokens = (allTokens ?? []).filter(
    (row: Record<string, unknown>) =>
      (!recipientSet || recipientSet.has(String(row.user_id))) &&
      !blockedByAuthor.has(String(row.user_id)),
  );

  // فلترة التفضيلات على السيرفر قبل الإرسال: اللي قافل النوع مش هيوصله.
  const userIds = [...new Set(tokens.map((row: Record<string, unknown>) => String(row.user_id)))];
  const muted = new Set<string>();
  const column = KIND_TO_COLUMN[kind];
  const CHUNK_USERS = 200;
  for (let i = 0; i < userIds.length; i += CHUNK_USERS) {
    const chunk = userIds.slice(i, i + CHUNK_USERS);
    const { data: prefRows } = await admin
      .from("notification_prefs")
      .select(`user_id, ${column}`)
      .in("user_id", chunk);
    (prefRows ?? []).forEach((row: Record<string, unknown>) => {
      if (row[column] === false) muted.add(String(row.user_id));
    });
  }

  const valid = tokens
    .filter((row: Record<string, unknown>) => !muted.has(String(row.user_id)))
    .map((row: Record<string, unknown>) => String(row.token ?? ""))
    .filter(isExpoToken);
  if (!valid.length) return json({ ok: true, skipped: "no_targets", kind });

  let sent = 0;
  let failed = 0;
  const CHUNK = 100;
  for (let i = 0; i < valid.length; i += CHUNK) {
    const batch = valid.slice(i, i + CHUNK).map((to) => ({
      to,
      title,
      body,
      sound: "default",
      data: { type: kind, deeplink: deeplink ?? undefined },
      richContent: { image: imageUrl },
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

  return json({ ok: true, kind, sent, failed, targeted: valid.length });
});
