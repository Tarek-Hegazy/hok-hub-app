// supabase/functions/app-update-push/index.ts
//
// إشعار «فيه تحديث جديد» لكل الأجهزة المسجلة، من صف في public.app_updates.
//
// الاستخدام (من السكربت scripts/announce-update.mjs أو بأمر واحد):
//   curl -X POST "$SUPABASE_URL/functions/v1/app-update-push" \
//     -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
//     -H "content-type: application/json" \
//     -d '{"version":"1.4.0","title":"دليل اللاعب وصل","points":["3 أدلة كاملة","خطة الماتش"]}'
//
// الأمان:
// - الطريق الأول: مفتاح السرفس رول (سيرفر‑سيرفر، للسكربت أو للـCI). مفيش سر في
//   الريبو، المفتاح في env وقت التشغيل بس.
// - الطريق التاني: JWT حساب أدمن (زي send-push) عشان اللوحة تقدر تناديها.
// - الإرسال نفسه بمفتاح السرفس، فتوكنات الأجهزة ماتخرجش بره الفانكشن.
//
// النشر: supabase functions deploy app-update-push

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
const CHUNK = 100;

const isExpoToken = (token: string) =>
  /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token) || /^[A-Za-z0-9_-]{20,}$/.test(token);

type Body = {
  version?: string;
  title?: string;
  points?: string[];
  deeplink?: string;
  /** إعادة الإرسال لصف اتسجل قبل كدا (الافتراضي: مش بيتبعت مرتين). */
  resend?: boolean;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "missing_token" }, 401);
  const bearer = authHeader.slice("Bearer ".length).trim();

  const admin = createClient(url, service);
  let callerId: string | null = null;

  if (bearer !== service) {
    // مش سرفس رول: لازم يكون مستخدم أدمن عنده صلاحية إرسال الإشعارات.
    const asUser = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userError } = await asUser.auth.getUser();
    const caller = userData?.user;
    if (userError || !caller) return json({ error: "invalid_token" }, 401);
    const { data: profile } = await admin
      .from("profiles")
      .select("account_type")
      .eq("id", caller.id)
      .maybeSingle();
    let allowed = profile?.account_type === "ADMIN";
    if (!allowed) {
      for (const args of [{ p_key: "notifications.send" }, { key: "notifications.send" }]) {
        const { data, error } = await asUser.rpc("effective_permission", args as never);
        if (!error && data === true) {
          allowed = true;
          break;
        }
      }
    }
    if (!allowed) return json({ error: "not_permitted" }, 403);
    callerId = caller.id;
  }

  let payload: Body;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  const version = (payload.version ?? "").trim();
  const title = (payload.title ?? "").trim();
  const points = Array.isArray(payload.points)
    ? payload.points.map((point) => String(point).trim()).filter(Boolean)
    : [];
  const deeplink = (payload.deeplink ?? "").trim() || "Updates";

  if (!version || !title) return json({ error: "version_and_title_required" }, 400);

  // 1) الصف: لو الإصدار متسجل قبل كدا بنستخدمه زي ما هو.
  const { data: existing, error: readError } = await admin
    .from("app_updates")
    .select("id, push_sent_at, push_sent_count")
    .eq("version", version)
    .maybeSingle();
  if (readError) {
    // الجدول لسه مش موجود (الـmigration ماتنفذتش) — رسالة واضحة بدل crash.
    const message = readError.message ?? "";
    if (/does not exist|schema cache|relation/i.test(message)) {
      return json(
        {
          error: "table_missing",
          hint: "نفّذ supabase/migrations/20261263_app_updates.sql في SQL Editor الأول، وبعدين حاول مرة أخرى.",
          detail: message,
        },
        409,
      );
    }
    return json({ error: "read_failed", detail: message }, 500);
  }

  let updateId = existing?.id as string | undefined;
  if (!updateId) {
    const { data: inserted, error: insertError } = await admin
      .from("app_updates")
      .insert({ version, title_ar: title, points_ar: points, deeplink, created_by: callerId })
      .select("id")
      .maybeSingle();
    if (insertError) {
      const message = insertError.message ?? "";
      if (/does not exist|schema cache|relation/i.test(message)) {
        return json(
          {
            error: "table_missing",
            hint: "نفّذ supabase/migrations/20261263_app_updates.sql في SQL Editor الأول، وبعدين حاول مرة أخرى.",
            detail: message,
          },
          409,
        );
      }
      return json({ error: "insert_failed", detail: message }, 500);
    }
    updateId = inserted?.id as string;
  } else if (existing?.push_sent_at && !payload.resend) {
    // نفس الإصدار اتبعت قبل كدا — مش بنبعت تاني بالغلط.
    return json({ ok: true, skipped: "already_sent", update_id: updateId }, 200);
  }

  // 2) نص الإشعار: أول نقطتين، والباقي في الشاشة.
  const bodyText =
    points.length > 0 ? points.slice(0, 2).join(" · ") : "افتح التطبيق تشوف الجديد.";
  const notificationBody = bodyText.length > 180 ? `${bodyText.slice(0, 177)}…` : bodyText;

  // 3) الأجهزة + تفضيلات أصحابها (نوع «أحداث» — شاشة التحديثات).
  const { data: tokenRows, error: tokensError } = await admin
    .from("device_tokens")
    .select("user_id, token")
    .limit(10000);
  if (tokensError) return json({ error: "tokens_lookup_failed", detail: tokensError.message }, 500);

  const userIds = [...new Set((tokenRows ?? []).map((row) => String(row.user_id)))];
  const muted = new Set<string>();
  const PREF_CHUNK = 200;
  for (let i = 0; i < userIds.length; i += PREF_CHUNK) {
    const chunk = userIds.slice(i, i + PREF_CHUNK);
    const { data: prefRows } = await admin
      .from("notification_prefs")
      .select("user_id, events")
      .in("user_id", chunk);
    (prefRows ?? []).forEach((row: Record<string, unknown>) => {
      if (row.events === false) muted.add(String(row.user_id));
    });
  }

  const tokens = [
    ...new Set(
      (tokenRows ?? [])
        .filter((row) => !muted.has(String(row.user_id)))
        .map((row) => String(row.token)),
    ),
  ].filter(isExpoToken);

  // 4) الإرسال على دفعات.
  let sent = 0;
  let failed = 0;
  for (let i = 0; i < tokens.length; i += CHUNK) {
    const batch = tokens.slice(i, i + CHUNK).map((to) => ({
      to,
      title,
      body: notificationBody,
      sound: "default",
      data: { deeplink, kind: "update", version },
    }));
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(batch),
      });
      const result = await response.json().catch(() => null);
      const tickets = Array.isArray(result?.data) ? result.data : [];
      tickets.forEach((ticket: { status?: string }) => {
        if (ticket?.status === "ok") sent += 1;
        else failed += 1;
      });
      if (tickets.length === 0) failed += batch.length;
    } catch {
      failed += batch.length;
    }
  }

  // 5) تسجيل الإرسال على الصف (عشان مايتكررش) + سجل البث.
  await admin
    .from("app_updates")
    .update({ push_sent_at: new Date().toISOString(), push_sent_count: sent })
    .eq("id", updateId);
  await admin.from("push_broadcasts").insert({
    title,
    body: notificationBody,
    deeplink,
    kind: "events",
    created_by: callerId,
    sent_count: sent,
    failed_count: failed,
  });

  return json({ ok: true, update_id: updateId, devices: tokens.length, sent, failed });
});
