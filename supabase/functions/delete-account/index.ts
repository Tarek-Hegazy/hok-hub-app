// supabase/functions/delete-account/index.ts
//
// حذف حساب المستخدم نهائيًا. بيتنادى من التطبيق (الإعدادات ← حذف الحساب) بعد
// ما المستخدم يأكد بكلمة السر.
//
// الأمان: الفنكشن بياخد الـJWT بتاع المستخدم من الهيدر، بيتحقق منه بالـanon key،
// وبيحذف **الحساب اللي صاحب التوكن بس**. مفيش أي يوزر id جاي من العميل، فمفيش
// طريقة حد يحذف حساب حد تاني.
//
// النشر: supabase functions deploy delete-account
// الإعدادات: SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY بيتحطوا تلقائي في Supabase.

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "missing_token" }, 401);

  // 1) مين اللي بيكلمنا؟ التوكن نفسه هو مصدر الهوية، مش أي حاجة في البادي.
  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  const user = userData?.user;
  if (userError || !user) return json({ error: "invalid_token" }, 401);

  const uid = user.id;
  const email = user.email ?? null;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  // 2) الملف الشخصي: لو مش موجود أصلًا، الحساب ممكن يكون اتحذف قبل كده.
  const { data: profile } = await admin
    .from("profiles")
    .select("id, account_type")
    .eq("id", uid)
    .maybeSingle();
  // حماية أدوار الإدارة: ADMIN و MODERATOR مش بيتحذفوا من التطبيق (لازم من
  // الـdashboard). أي دور تاني — USER و SHOP_OWNER و CONTENT_CREATOR و
  // STREAMER — بيتحذف عادي بكل اللي يخصه.
  if (["ADMIN", "MODERATOR"].includes(String(profile?.account_type ?? ""))) {
    return json({ error: "admin_account_protected" }, 403);
  }

  const failed: string[] = [];
  const step = async (label: string, fn: () => PromiseLike<{ error: unknown }>) => {
    const { error } = await fn();
    if (error) failed.push(`${label}: ${(error as { message?: string }).message ?? "unknown"}`);
  };

  // 3) الصور: avatars/<uid>/... و community-posts/<uid>/...
  for (const bucket of ["avatars", "community-posts"]) {
    const { data: files } = await admin.storage.from(bucket).list(uid, { limit: 1000 });
    if (files && files.length > 0) {
      const paths = files.map((f) => `${uid}/${f.name}`);
      await step(`storage:${bucket}`, () => admin.storage.from(bucket).remove(paths));
    }
  }

  // 4) البيانات المرتبطة بالحساب. الترتيب مهم عشان المفاتيح الأجنبية.
  await step("team_messages", () => admin.from("team_messages").delete().eq("sender_id", uid));
  await step("community_event_entries", () =>
    admin.from("community_event_entries").delete().eq("user_id", uid));
  await step("team_join_requests", () =>
    admin.from("team_join_requests").delete().eq("user_id", uid));
  await step("team_members", () => admin.from("team_members").delete().eq("user_id", uid));
  await step("hero_votes", () => admin.from("hero_votes").delete().eq("user_id", uid));
  await step("user_feedback", () => admin.from("user_feedback").delete().eq("user_id", uid));
  // بلاغاته هو (اللي هو قدّمها) بتتشال. البلاغات اللي اتعملت **عليه** مش بنلمسها:
  // `reported_user_id` NOT NULL وعليه FK بـON DELETE CASCADE، فبيمسحوا نفسهم
  // مع صف البروفايل تحت. أي محاولة نفصلها (update لـnull) هتفشل دايمًا.
  await step("chat_reports", () => admin.from("chat_reports").delete().eq("reporter_id", uid));
  await step("profile_permission_grants", () =>
    admin.from("profile_permission_grants").delete().eq("profile_id", uid));
  await step("account_offers", () => admin.from("account_offers").delete().eq("owner_id", uid));
  await step("charge_offers", () => admin.from("charge_offers").delete().eq("owner_id", uid));
  await step("community_events", () => admin.from("community_events").delete().eq("created_by", uid));
  await step("profiles", () => admin.from("profiles").delete().eq("id", uid));

  // 5) الحساب نفسه (auth.users). ده اللي بيمنع الدخول تاني بنفس الإيميل.
  const { error: authError } = await admin.auth.admin.deleteUser(uid);
  if (authError) {
    failed.push(`auth.users: ${authError.message}`);
    return json({ error: "partial_delete", failed }, 500);
  }

  // 6) سجل حذف مجهول: تاريخ + بصمة الإيميل، من غير الإيميل نفسه.
  //    Google Play بيطلب إثبات إن الطلب اتنفّذ.
  const emailHash = email
    ? Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase())),
      ),
    ).map((b) => b.toString(16).padStart(2, "0")).join("")
    : null;
  await admin.from("account_deletions").insert({ email_hash: emailHash, source: "in_app" });

  return json({ ok: true, failed });
});
