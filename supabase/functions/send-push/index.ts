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

// صورة الإشعار الكبيرة: Expo Push بيدعم richContent.image، والملف ده متاح
// على دومين التطبيق نفسه (public/logo.png بيتنشر مع نسخة الويب)، فمفيش رابط
// مؤقت ولا محتاج نرفع الصورة على أي مكان تاني.
const NOTIFICATION_IMAGE_URL = "https://hok-hub-app.vercel.app/logo.png";

// نفس مفاتيح التفضيلات اللي في التطبيق (src/lib/notificationPrefs.ts).
const KIND_TO_COLUMN: Record<string, string> = {
  teamMessages: "team_messages",
  teamRequests: "team_requests",
  events: "events",
  codes: "codes",
  partners: "partners",
  tournaments: "tournaments",
  heroes: "heroes",
  items: "items",
  emblems: "emblems",
  spells: "spells",
};

/**
 * تصنيف الإشعار من الوجهة اللي بيفتحها — مش من اختيار الأدمن. الأدمن بيختار
 * القسم (بطل/معدة/أركانا/تعويذة/شركاء/فرق...) والنوع بيطلع من الاختيار ده.
 */
function kindFromDeeplink(deeplink: string | null): string | null {
  if (!deeplink) return null;
  const value = deeplink.toLowerCase();
  if (value.startsWith("hero/") || value.includes("herolist") || value.includes("heroeslist"))
    return "heroes";
  if (value.startsWith("item/") || value.includes("itemslist") || value.includes("equipment"))
    return "items";
  if (value.includes("emblem") || value.includes("arcana")) return "emblems";
  if (value.includes("spell")) return "spells";
  if (value.includes("accountmarket") || value.includes("offers")) return "partners";
  if (value.includes("team")) return "teamMessages";
  if (value.includes("redeemcodes") || value.includes("codes") || value.includes("code"))
    return "codes";
  if (value.includes("updates") || value.includes("event")) return "events";
  return null;
}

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
  // الصلاحية مش «أدمن بس»: أي حساب نوعه عنده صلاحية notifications.send
  // (أو منحة فردية) يقدر يبعت. الأدمن بيعدّي دايمًا.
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

  let payload: { title?: string; body?: string; deeplink?: string; kind?: string; imageUrl?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  const title = (payload.title ?? "").trim();
  const body = (payload.body ?? "").trim();
  const deeplink = (payload.deeplink ?? "").trim() || null;
  // صورة الإشعار: بتيجي من الشاشة (صورة البطل/المعدة اللي اتاختارت)، ولو
  // مش موجودة بنرجع لصورة التطبيق.
  const rawImage = (payload.imageUrl ?? "").trim();
  const imageUrl = /^https?:\/\//i.test(rawImage) ? rawImage : NOTIFICATION_IMAGE_URL;
  // «إشعارات إدارية»: نوع بيوصل للكل ومابيتبعش تفضيلات المستخدم — حتى لو قافل
  // كل الإشعارات. باقي الأنواع زي ما هي.
  // «إدارية» هي الوحيدة اللي بتعدّي على التفضيلات. أي إشعار تاني نوعه بيتحدد
  // من وجهته على السيرفر (مش من العميل)، ولو مفيش وجهة يبقى «أحداث».
  const derivedKind = kindFromDeeplink(deeplink);
  const kind =
    payload.kind === "admin" && !derivedKind
      ? "admin"
      : derivedKind ?? (payload.kind && KIND_TO_COLUMN[payload.kind] ? payload.kind : "events");

  if (!title || !body) return json({ error: "title_and_body_required" }, 400);

  // 1) توكنات الأجهزة، وبعدها تفضيلات أصحابها في نداء تاني.
  // مفيش FK بين الجدولين، فـPostgREST مش بيعرف يعمل embed بينهم (PGRST200).
  const { data: tokenRows, error: tokensError } = await admin
    .from("device_tokens")
    .select("user_id, token")
    .limit(10000);
  if (tokensError) return json({ error: "tokens_lookup_failed", detail: tokensError.message }, 500);

  const userIds = [...new Set((tokenRows ?? []).map((row: Record<string, unknown>) => String(row.user_id)))];

  const prefsByUser = new Map<string, Record<string, boolean>>();
  const PREF_CHUNK = 200;
  for (let i = 0; i < userIds.length; i += PREF_CHUNK) {
    const chunk = userIds.slice(i, i + PREF_CHUNK);
    const { data: prefRows, error: prefsError } = await admin
      .from("notification_prefs")
      .select("user_id, team_messages, team_requests, events, codes")
      .in("user_id", chunk);
    if (prefsError) return json({ error: "prefs_lookup_failed", detail: prefsError.message }, 500);
    (prefRows ?? []).forEach((row: Record<string, unknown>) => {
      prefsByUser.set(String(row.user_id), row as Record<string, boolean>);
    });
  }

  const column = KIND_TO_COLUMN[kind];
  // اللي ملهوش صف تفضيلات بيبقى مفعّل (نفس الافتراضي في التطبيق).
  const targets =
    kind === "admin"
      ? (tokenRows ?? [])
      : (tokenRows ?? []).filter((row: Record<string, unknown>) => {
          const prefs = prefsByUser.get(String(row.user_id));
          if (!prefs) return true;
          return prefs[column] !== false;
        });

  // الأدمن بيستقبل إشعاره بنفسه كمان، عشان يتأكد بنفسه إن الإرسال وصل.
  // بنضيف أجهزته مهما كانت تفضيلاته — ده جهاز الإرسال نفسه مش مستخدم عادي.
  const { data: callerTokens } = await admin
    .from("device_tokens")
    .select("token")
    .eq("user_id", caller.id);
  const adminDevices = (callerTokens ?? []).length;

  const validTokens = [
    ...new Set([
      ...targets.map((row: Record<string, unknown>) => String(row.token)),
      ...(callerTokens ?? []).map((row: Record<string, unknown>) => String(row.token)),
    ]),
  ].filter(isExpoToken);

  if (validTokens.length === 0) {
    const { data: record } = await admin
      .from("push_broadcasts")
      .insert({ title, body, deeplink, kind, created_by: caller.id, sent_count: 0, failed_count: 0 })
      .select("id")
      .maybeSingle();
    return json({
      ok: true,
      sent: 0,
      failed: 0,
      targeted: 0,
      adminDevices,
      broadcastId: record?.id ?? null,
    });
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
      // الصورة الكبيرة جنب نص الإشعار.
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
    skipped: (tokenRows ?? []).length - validTokens.length,
    adminDevices,
    broadcastId: record?.id ?? null,
  });
});
