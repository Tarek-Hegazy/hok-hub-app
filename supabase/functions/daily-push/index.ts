// supabase/functions/daily-push/index.ts
//
// تذكير يومي واحد بالكتير، نوعه بيتغير كل يوم عشوائيًا (بطل / معدة / أركانا /
// تعويذة / فرق / أحداث / عروض حسابات / عروض شحن)، ومعاه صورة العنصر.
//
// إزاي بيشتغل: pg_cron بينده الدالة كل ١٠ دقايق. أول نداء في اليوم بيسجّل
// صف اليوم في daily_push_state ويختار نوع اليوم + وقت الإرسال العشوائي (جوّه
// واحد من أربع فترات: صبح / بعد الضهر / مغرب / ليل). بعد كده أي نداء بعد
// الوقت المختار بيبعت الإشعار مرة واحدة ويسجّل sent_at.
//
// الأمان: البوابة بتتحقق من الـJWT (مفتاح anon)، والدالة كمان بتتأكد إن
// الهيدر x-cron-secret مطابق للسر اللي في إعدادات الدالة، فمحدش يقدر يبعتها
// من برّه بالـanon key لوحده.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const LOGO_URL = "https://hok-hub-app.vercel.app/logo.png";

// رابط صورة الإشعار لازم يكون URL حقيقي. فيه صفوف في الداتابيز مخزّنة النص
// "null" بدل ما تكون فاضية (زي أركانا الأدوار)، وكانت بتتبعت كصورة فالإشعار
// يطلع من غير صورة خالص. أي قيمة مش http بترجع صورة اللوجو.
const safeImage = (value: unknown): string => {
  if (typeof value !== "string") return LOGO_URL;
  const url = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : LOGO_URL;
};
const TIME_ZONE = "Africa/Cairo";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

type PushType =
  | "hero"
  | "item"
  | "arcana"
  | "spell"
  | "teams"
  | "events"
  | "charge"
  | "codes"
  | "tier"
  | "compare"
  | "updates";

const ALL_TYPES: PushType[] = [
  "hero",
  "item",
  "arcana",
  "spell",
  "teams",
  "events",
  "charge",
  "codes",
  "tier",
  "compare",
  "updates",
];

// فترات الإرسال (بتوقيت القاهرة): صبح، بعد الضهر، مغرب، ليل.
const WINDOWS: Array<[number, number]> = [
  [9, 11],
  [13, 16],
  [18, 19.5],
  [21, 23],
];

/** تاريخ اليوم بتوقيت القاهرة بصيغة YYYY-MM-DD. */
function cairoDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);
}

/** فرق التوقيت الفعلي للقاهرة في يوم معيّن (بيتغير مع التوقيت الصيفي). */
function cairoOffsetMinutes(day: string): number {
  const probe = new Date(`${day}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    timeZoneName: "shortOffset",
  }).formatToParts(probe);
  const raw = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT+2";
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(raw);
  if (!match) return 120;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** يحوّل «ساعة:دقيقة» بتوقيت القاهرة لـISO UTC. */
function cairoToUtcIso(day: string, minutesFromMidnight: number): string {
  const offset = cairoOffsetMinutes(day);
  const base = Date.parse(`${day}T00:00:00Z`) + minutesFromMidnight * 60_000 - offset * 60_000;
  return new Date(base).toISOString();
}

function pick<T>(rows: T[]): T | null {
  if (!rows.length) return null;
  return rows[Math.floor(Math.random() * rows.length)];
}

/** اسم عربي من عمود jsonb متعدد اللغات. */
function arabicName(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const candidate = record.ar ?? record.arabic ?? record.en;
    if (typeof candidate === "string") return candidate;
  }
  return "";
}

const isPushToken = (token: string) =>
  /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token) || /^[A-Za-z0-9_-]{20,}$/.test(token);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const secret = Deno.env.get("DAILY_PUSH_SECRET") ?? "";
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return json({ error: "forbidden" }, 403);
  }

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const now = new Date();
  const day = cairoDay(now);
  const yesterday = cairoDay(new Date(now.getTime() - 86_400_000));

  // 1) كادنس ٤٨ ساعة: الإشعار مبيتبعتش غير كل يومين. آخر يوم اتبعت فيه فعلًا
  // لو كان النهاردة أو إمبارح، اليوم مش يوم إرسال — بنرجع من غير ما نعمل صف
  // للنهاردة، فالوظيفة تفضل شغالة كل ١٠ دقايق وتقرر بنفسها.
  const { data: lastSentRow } = await admin
    .from("daily_push_state")
    .select("day")
    .not("sent_at", "is", null)
    .order("day", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastSentRow?.day) {
    const lastDay = String(lastSentRow.day);
    const gapDays = Math.round(
      (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${lastDay}T00:00:00Z`)) / 86_400_000,
    );
    if (gapDays < 2) {
      return json({ ok: true, day, skipped: "every_48h", last_sent_day: lastDay });
    }
  }

  // 2) صف اليوم: بيتعمل مرة واحدة بس في أول نداء بعد نص الليل.
  let { data: todayRow } = await admin
    .from("daily_push_state")
    .select("*")
    .eq("day", day)
    .maybeSingle();

  if (!todayRow) {
    const { data: previous } = await admin
      .from("daily_push_state")
      .select("push_type")
      .eq("day", yesterday)
      .maybeSingle();
    const previousType = (previous?.push_type ?? null) as PushType | null;

    // النوع مش بيتكرر يومين ورا بعض إلا بنسبة صغيرة (١٠٪).
    let type = pick(ALL_TYPES)!;
    if (previousType && type === previousType) {
      const retry = pick(ALL_TYPES.filter((item) => item !== previousType));
      if (retry && Math.random() < 0.9) type = retry;
    }

    const [from, to] = WINDOWS[Math.floor(Math.random() * WINDOWS.length)];
    const minutes = Math.round((from + Math.random() * (to - from)) * 60);
    const scheduledAt = cairoToUtcIso(day, minutes);

    const { data: inserted, error: insertError } = await admin
      .from("daily_push_state")
      .insert({ day, push_type: type, scheduled_at: scheduledAt })
      .select("*")
      .single();
    if (insertError) return json({ error: "state_insert_failed", detail: insertError.message }, 500);
    todayRow = inserted;
  }

  if (todayRow.sent_at) return json({ ok: true, skipped: "already_sent", day });

  if (new Date(todayRow.scheduled_at).getTime() > now.getTime()) {
    return json({ ok: true, skipped: "not_due", day, scheduled_at: todayRow.scheduled_at });
  }

  // 3) اختيار عنصر عشوائي من نوع اليوم وبناء نص الإشعار.
  const type = todayRow.push_type as PushType;
  let title = "هوك هب";
  let body = "افتح التطبيق وشوف الجديد";
  let deeplink = "";
  let imageUrl = LOGO_URL;
  let refId: string | null = null;
  // نوع الإشعار = القسم اللي التذكير بيتكلم عنه. اللي قافل النوع ده مش هيوصله.
  let kind = "events";

  if (type === "hero") {
    kind = "heroes";
    const { data } = await admin
      .from("heroes")
      .select("id,name,image_url,role")
      .eq("is_visible", true)
      .limit(200);
    const row = pick(data ?? []) as Record<string, unknown> | null;
    if (row) {
      refId = String(row.id);
      const name = arabicName(row.name);
      title = "متنساش تشوف بطل النهاردة 👀";
      body = `${name} — شوف البيلد والأسرار بتاعته عشان تستفيد`;
      deeplink = `hero/${refId}`;
      if (typeof row.image_url === "string" && row.image_url) imageUrl = row.image_url;
    }
  } else if (type === "item") {
    kind = "items";
    const { data } = await admin.from("equipment").select("id,name,image_url").limit(200);
    const row = pick(data ?? []) as Record<string, unknown> | null;
    if (row) {
      refId = String(row.id);
      const name = arabicName(row.name);
      title = "معدة النهاردة 🛡️";
      body = `متنساش تشوف ${name} عشان تستفيد منها في ماتشاتك`;
      deeplink = `item/${refId}`;
      if (typeof row.image_url === "string" && row.image_url) imageUrl = row.image_url;
    }
  } else if (type === "arcana") {
    kind = "emblems";
    const { data } = await admin
      .from("emblems")
      .select("id,name,icon_url")
      .eq("is_visible", true)
      .limit(200);
    const row = pick(data ?? []) as Record<string, unknown> | null;
    if (row) {
      refId = String(row.id);
      title = "أركانا النهاردة 🔮";
      body = `${arabicName(row.name)} — شوف إمتى تستخدمها في البيلد`;
      deeplink = "EmblemsList";
      if (typeof row.icon_url === "string" && row.icon_url) imageUrl = row.icon_url;
    }
  } else if (type === "spell") {
    kind = "spells";
    const { data } = await admin
      .from("spells")
      .select("id,name,image_url")
      .eq("is_visible", true)
      .limit(200);
    const row = pick(data ?? []) as Record<string, unknown> | null;
    if (row) {
      refId = String(row.id);
      title = "تعويذة النهاردة ✨";
      body = `${arabicName(row.name)} — اعرف استخداماتها الصح`;
      deeplink = "SpellsList";
      if (typeof row.image_url === "string" && row.image_url) imageUrl = row.image_url;
    }
  } else if (type === "teams") {
    kind = "teamMessages";
    title = "دور على فريق؟ 👥";
    body = "في فرق بتدور على لاعبين — شوف المتاح وابعت طلب";
    deeplink = "Teams";
  } else if (type === "events") {
    kind = "events";
    title = "في أحداث جديدة 🎯";
    body = "شوف الأحداث الجارية وشارك فيها";
    deeplink = "Community";
  } else if (type === "codes") {
    kind = "codes";
    title = "أكواد جديدة 🎁";
    body = "في أكواد استرداد — جرب حظك";
    deeplink = "RedeemCodes";
  } else if (type === "tier") {
    kind = "heroes";
    title = "شوف التير ليست 🏆";
    body = "التير ليست اتحدثت — شوف مين طالع";
    deeplink = "TierList";
  } else if (type === "compare") {
    kind = "heroes";
    title = "قارن بناءين ⚔️";
    body = "قارن بين بيلدين وشوف الأنسب";
    deeplink = "BuildCompare";
  } else if (type === "updates") {
    kind = "codes";
    title = "في جديد في هوك هب ✨";
    body = "شوف آخر التحديثات والإضافات";
    deeplink = "Updates";
  } else if (type === "charge") {
    // الشحن: مواقع رسمية موثقة. النوع بيتحكم فيه تفضيل «الشركاء» الموجود.
    kind = "partners";
    title = "محتاج تشحن؟ 💳";
    body = "الشحن من المواقع الرسمية الموثقة — شوف الطرق المتاحة";
    deeplink = "الشحن";
  }

  // 4) الإرسال لكل الأجهزة المسجلة.
  const KIND_TO_COLUMN: Record<string, string> = {
    heroes: "heroes",
    items: "items",
    emblems: "emblems",
    spells: "spells",
    teamMessages: "team_messages",
    events: "events",
    codes: "codes",
    partners: "partners",
  };
  // لو النوع مالوش عمود تفضيل، مش بنعمل استعلام بفلتر غلط.
  const column: string | null = KIND_TO_COLUMN[kind] ?? null;
  const { data: tokens } = await admin.from("device_tokens").select("user_id,token").limit(10000);
  const userIds = [...new Set((tokens ?? []).map((row: Record<string, unknown>) => String(row.user_id)))];
  const muted = new Set<string>();
  for (let i = 0; column && i < userIds.length; i += 200) {
    const { data: prefRows } = await admin
      .from("notification_prefs")
      .select(`user_id, ${column}`)
      .in("user_id", userIds.slice(i, i + 200));
    (prefRows ?? []).forEach((row: Record<string, unknown>) => {
      if (row[column] === false) muted.add(String(row.user_id));
    });
  }
  const pairs = (tokens ?? [])
    .filter((row: Record<string, unknown>) => !muted.has(String(row.user_id)))
    .map((row: Record<string, unknown>) => ({
      userId: String(row.user_id ?? ""),
      token: String(row.token ?? ""),
    }))
    .filter((p) => isPushToken(p.token));

  // نوع «الأحداث»: لو مفيش حدث شغال فعلاً، الإشعار مايتبعتش.
  if (type === "events") {
    const { data: activeEvents } = await admin
      .from("community_events")
      .select("id")
      .eq("is_active", true)
      .limit(1);
    if (!(activeEvents ?? []).length) {
      return json({ ok: true, day, skipped: "no_active_event" });
    }
  }

  // نوع «الفرق»: مين فعلاً عنده طلبات انضمام معلقة على فريقه؟
  const leadersWithRequests = new Set<string>();
  if (type === "teams") {
    const { data: pending } = await admin
      .from("team_join_requests")
      .select("team_id")
      .eq("status", "pending")
      .limit(2000);
    const teamIds = [...new Set((pending ?? []).map((row: Record<string, unknown>) => String(row.team_id ?? "")))].filter(Boolean);
    if (teamIds.length) {
      const { data: teamRows } = await admin.from("teams").select("leader_id").in("id", teamIds);
      (teamRows ?? []).forEach((row: Record<string, unknown>) => {
        const leader = String(row.leader_id ?? "");
        if (leader) leadersWithRequests.add(leader);
      });
    }
  }

  // تقسيم المستلمين: صاحب فريق عنده طلبات ياخد نص الطلبات، والباقي ياخد النص المحايد.
  const groups: Array<{ tokens: string[]; title: string; body: string; deeplink: string }> = [];
  if (type === "teams") {
    const withRequests = pairs.filter((p) => leadersWithRequests.has(p.userId));
    const others = pairs.filter((p) => !leadersWithRequests.has(p.userId));
    if (withRequests.length) {
      groups.push({
        tokens: withRequests.map((p) => p.token),
        title: "عندك طلبات انضمام 👥",
        body: "فيه ناس عايزة تنضم لفريقك — راجع الطلبات",
        deeplink: "Teams",
      });
    }
    if (others.length) {
      groups.push({
        tokens: others.map((p) => p.token),
        title: "دور على فريق؟ 👥",
        body: "في فرق بتدور على لاعبين — شوف المتاح وابعت طلب",
        deeplink: "Teams",
      });
    }
  } else if (pairs.length) {
    groups.push({ tokens: pairs.map((p) => p.token), title, body, deeplink });
  }

  let sent = 0;
  let failed = 0;
  const CHUNK = 100;
  for (const group of groups) {
    for (let i = 0; i < group.tokens.length; i += CHUNK) {
      const batch = group.tokens.slice(i, i + CHUNK).map((to) => ({
        to,
        title: group.title,
        body: group.body,
        sound: "default",
        data: { type: kind, deeplink: group.deeplink || undefined },
        richContent: { image: safeImage(imageUrl) },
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
  }

  const valid = { length: pairs.length };

  await admin
    .from("daily_push_state")
    .update({
      sent_at: new Date().toISOString(),
      sent_count: sent,
      failed_count: failed,
      title,
      body,
      deeplink,
      image_url: safeImage(imageUrl),
      ref_id: refId,
    })
    .eq("day", day);

  return json({ ok: true, day, type, kind, sent, failed, targeted: valid.length });
});
