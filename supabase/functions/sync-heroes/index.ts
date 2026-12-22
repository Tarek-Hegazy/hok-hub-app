// supabase/functions/sync-heroes/index.ts
//
// سحب بيانات الأبطال من مصدر عام (hokstats.gg) وتحديث جدول heroes — من غير أي
// تجاوز لحماية تقنية. المصدر الرسمي (Camp API) محمي بتوكن camp-security،
// فمش بنلمسه هنا؛ ده المسار النضيف اللي بيشتغل تلقائيًا.
//
// إزاي بيتشغّل:
//   • pg_cron كل يوم (select cron.schedule في الميجريشن) بينده الدالة بالتوكن
//     اللي في app_settings.hero_sync_token.
//   • زرار الأدمن في التطبيق بينده الدالة بـJWT المستخدم، والدالة بتتحقق إنه ADMIN.
//
// الوضعين:
//   POST ?mode=check  → كشف بس: بيقارن المصدر بالداتابيز ويرجّع الفرق، مفيش كتابة.
//   POST (افتراضي)    → بيسحب الأبطال الجداد بس. مفيش تحديث لصف موجود أبدًا.
//
// الترجمة: لو GEMINI_API_KEY متظبط، النصوص بتتترجم للعربي بمصطلحات اللعبة اللي
// في التطبيق (glossary) وأسماء الأبطال والمهارات ما بتتترجمش حرفيًا. لو المفتاح
// مش موجود، الصف بيتسجل بالإنجليزي و needs_translation = true بدل عربي مزيّف.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { parseHeroIndex, parseHeroPage } from "./parse.mjs";

const SOURCE = "hokstats.gg";
const INDEX_URL = "https://hokstats.gg/heroes/";
const HERO_URL = (slug: string) => `https://hokstats.gg/heroes/${slug}/`;
const UA = "HokHub-Sync/1.0 (+https://hok-hub-app.vercel.app; daily hero sync)";
const MAX_NEW_PER_RUN = 10;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-sync-token",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

// مصطلحات اللعبة كما هي مستخدمة في التطبيق (مأخوذة من صفوف heroes الحالية).
const ROLE_AR: Record<string, string> = {
  Fighter: "مقاتل",
  Mage: "ساحر",
  Marksman: "قناص",
  Support: "داعم",
  Assassin: "قاتل",
  Tank: "مدافع",
};
const LANE_AR: Record<string, string> = {
  "Clash Lane": "مسار الاشتباك",
  "Mid Lane": "المسار الأوسط",
  Jungle: "قتال الأدغال",
  "Farm Lane": "مسار الحصاد",
  Roam: "تجوّل",
};

type IndexHero = { name: string; slug: string; tier: string | null; lanes: string[]; imageUrl: string | null };

const normalize = (value: string) => String(value ?? "").toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, "");

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return await res.text();
}

async function translate(
  payload: { name: string; roles: string[]; lane: string | null; skills: { name: string; description: string }[] },
): Promise<{ name: string | null; roles: string[]; lane: string | null; skills: { name: string; description: string }[] } | null> {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return null;

  const prompt = `Translate Honor of Kings hero data to Arabic for an Arabic companion app.
Rules:
- Keep hero names and skill names in English (do NOT translate or transliterate proper names).
- Use these exact game terms: ${Object.entries(ROLE_AR).map(([en, ar]) => `${en}=${ar}`).join(", ")}; ${Object.entries(LANE_AR).map(([en, ar]) => `${en}=${ar}`).join(", ")}.
- Translate skill descriptions naturally, keeping numbers and percentages unchanged.
- Return JSON only: {"skills":[{"name":"<unchanged English>","description":"<Arabic>"}]}
Data: ${JSON.stringify({ skills: payload.skills })}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: AbortSignal.timeout(45_000),
    },
  );
  if (!res.ok) return null;
  const data = await res.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const byName = new Map<string, string>();
    for (const s of parsed?.skills ?? []) byName.set(String(s.name), String(s.description ?? ""));
    return {
      name: null,
      roles: payload.roles.map((r) => ROLE_AR[r] ?? r),
      lane: payload.lane ? LANE_AR[payload.lane] ?? payload.lane : null,
      skills: payload.skills.map((s) => ({ name: s.name, description: byName.get(s.name) ?? s.description })),
    };
  } catch {
    return null;
  }
}

function buildRow(template: Record<string, unknown>, hero: IndexHero, page: ReturnType<typeof parseHeroPage>, ar: Awaited<ReturnType<typeof translate>>) {
  const rolesEn = page.roles.length ? page.roles : [];
  const rolesAr = ar?.roles?.length ? ar.roles : rolesEn.map((r) => ROLE_AR[r] ?? r);
  const laneEn = page.lane ?? hero.lanes[0] ?? null;
  const laneAr = ar?.lane ?? (laneEn ? LANE_AR[laneEn] ?? laneEn : null);

  const row: Record<string, unknown> = { ...template };
  for (const key of Object.keys(row)) {
    const value = row[key];
    if (Array.isArray(value)) row[key] = [];
    else if (value && typeof value === "object") row[key] = {};
    else if (typeof value === "number") row[key] = 0;
    else row[key] = null;
  }

  row.id = hero.slug;
  row.name = { en: page.name, ar: null };
  row.hero_title = { en: "", ar: null };
  row.description = { en: page.nameZh ? `${page.name} (${page.nameZh})` : page.name, ar: null };
  row.role = { ar: rolesAr[0] ?? null, all: rolesAr };
  row.lane = { ar: laneAr };
  row.tier = page.tier ?? hero.tier ?? null;
  row.image_url = hero.imageUrl ?? page.imageUrl ?? null;
  row.skills = page.skills.map((skill, index) => ({
    skillIndex: index,
    isPassive: skill.kind === "passive",
    isUlt: skill.kind === "ultimate",
    skillName: ar?.skills?.[index]?.name ?? skill.name,
    skillDesc: ar?.skills?.[index]?.description ?? skill.description,
    skillIcon: skill.iconUrl,
    skillTag: [],
  }));
  row.sync_source = SOURCE;
  row.needs_translation = !ar;
  row.updated_at = new Date().toISOString();

  return row;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST" && req.method !== "GET") return json({ error: "method not allowed" }, 405);

  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") === "check" ? "check" : "apply";

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // 1) تصريح: توكن الكرون من app_settings، أو مستخدم أدمن.
  let actor = "cron";
  const syncToken = req.headers.get("x-sync-token");
  if (syncToken) {
    const { data } = await admin.from("app_settings").select("value").eq("key", "hero_sync_token").maybeSingle();
    if (!data?.value || data.value !== syncToken) return json({ error: "bad sync token" }, 401);
  } else {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "unauthorized" }, 401);
    const { data: userData } = await admin.auth.getUser(token);
    const userId = userData?.user?.id;
    if (!userId) return json({ error: "unauthorized" }, 401);
    const { data: profile } = await admin.from("profiles").select("account_type").eq("id", userId).maybeSingle();
    if (profile?.account_type !== "ADMIN") return json({ error: "admin only" }, 403);
    actor = `user:${userId}`;
  }

  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  let found = 0;
  let added = 0;
  let pending = 0;
  const newHeroes: { slug: string; name: string }[] = [];
  const addedHeroes: string[] = [];

  try {
    const index = parseHeroIndex(await fetchText(INDEX_URL));
    found = index.count;
    if (!found) throw new Error("تعذّر قراءة قائمة الأبطال من المصدر");

    const { data: existing, error: existingError } = await admin.from("heroes").select("id,name").limit(1000);
    if (existingError) throw existingError;
    const known = new Set<string>();
    for (const row of existing ?? []) {
      known.add(normalize(String(row.id)));
      known.add(normalize((row.name as { en?: string } | null)?.en ?? ""));
    }

    const fresh = index.heroes.filter((h) => !known.has(normalize(h.slug)) && !known.has(normalize(h.name)));

    for (const hero of fresh.slice(0, MAX_NEW_PER_RUN)) {
      try {
        const page = parseHeroPage(await fetchText(HERO_URL(hero.slug)), hero.slug);
        if (!page.roles.length || !page.skills.length) {
          // صفحة لسه stub (زي صفحة بطل قبل إصداره): منكتبش صف ناقص.
          pending += 1;
          newHeroes.push({ slug: hero.slug, name: page.name || hero.name });
          continue;
        }
        if (mode === "check") {
          newHeroes.push({ slug: hero.slug, name: page.name });
          continue;
        }

        const { data: template } = await admin.from("heroes").select("*").limit(1).single();
        const ar = await translate({
          name: page.name,
          roles: page.roles,
          lane: page.lane,
          skills: page.skills.map((s) => ({ name: s.name, description: s.description })),
        });
        const row = buildRow(template ?? {}, hero, page, ar);
        const { error: insertError } = await admin.from("heroes").upsert([row], { onConflict: "id", ignoreDuplicates: true });
        if (insertError) throw insertError;
        added += 1;
        addedHeroes.push(page.name);
      } catch (err) {
        errors.push(`${hero.slug}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const summary = {
      ok: errors.length === 0,
      mode,
      source: SOURCE,
      actor,
      found,
      declared: index.declared,
      newHeroes,
      added,
      addedHeroes,
      pending,
      errors,
      startedAt,
      finishedAt: new Date().toISOString(),
    };

    if (mode === "apply") {
      await admin.from("sync_runs").insert({
        started_at: startedAt,
        finished_at: summary.finishedAt,
        mode,
        source: SOURCE,
        actor,
        found,
        added,
        pending,
        errors: errors.length,
        ok: summary.ok,
        details: summary,
      });
    }

    return json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (mode === "apply") {
      await admin.from("sync_runs").insert({
        started_at: startedAt,
        finished_at: new Date().toISOString(),
        mode,
        source: SOURCE,
        actor,
        found,
        added,
        pending,
        errors: errors.length + 1,
        ok: false,
        details: { error: message, errors },
      });
    }
    return json({ ok: false, mode, source: SOURCE, error: message, errors }, 500);
  }
});
