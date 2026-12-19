// supabase/functions/upload-feedback-image/index.ts
//
// رفع صورة رسالة «تواصل معنا» من السيرفر. التطبيق بيبعت الصورة كـbase64،
// والفنكشن بتتحقق وترفعها بنفسها على bucket `feedback-images` (خاص) وترجّع
// المسار اللي بيتكتب في `user_feedback.image_path`.
//
// السبب: رفع الصورة من العميل (fetch/XHR على storage) بيعلّق في بناء الويب —
// الطلب بيوصل السيرفر بس الرد ما بيرجعش للعميل. الفنكشن بتتخطى المشكلة دي
// وبتشتغل بنفس الكود على الويب والموبايل.
//
// الأمان:
// - لازم Authorization: Bearer <JWT> — توكن مستخدم أو المفتاح العام (الزائر)،
//   لأن فورم «تواصل معنا» نفسه مسموح للزوار (سياسة insert على user_feedback
//   بتسمح بـuser_id = null). التوكن الغلط بيترفض.
// - النوع مسموح: image/jpeg أو image/png بس.
// - الحجم ≤ 5 ميجا بعد فك الترميز (نفس سقف الباكِت).
// - المسار لازم يطابق شكل `feedback/<uuid>/<اسم الملف>` وإلا بيتولّد مسار جديد.
//
// النشر: supabase functions deploy upload-feedback-image
// الإعدادات: SUPABASE_URL و SUPABASE_ANON_KEY و SUPABASE_SERVICE_ROLE_KEY
// بيتحطوا تلقائي في Supabase.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const BUCKET = "feedback-images";
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png"]);
const PATH_RE = /^feedback\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const decodeBase64 = (value: string): Uint8Array => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const newPath = (): string => {
  const folder = crypto.randomUUID();
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  return `feedback/${folder}/${name}`;
};

/** فك حمولة الـJWT (base64url) من غير تحقق من التوقيع — البوابة بتتحقق منه. */
const decodeJwtPayload = (token: string): { role?: string } | null => {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const parsed = JSON.parse(json);
    return typeof parsed === "object" && parsed !== null ? (parsed as { role?: string }) : null;
  } catch {
    return null;
  }
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "missing_token" }, 401);
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return json({ error: "missing_token" }, 401);

  // التوكن لازم يكون توكن مشروع صالح: توكن مستخدم، أو توكن بدور anon
  // (المفتاح العام القديم أو الـpublishable الجديد — البوابة بتتحقق من التوقيع
  // لما verify_jwt=true، وهنا بنتحقق من الشكل والدور).
  // ملاحظة: مش بنقارن بـSUPABASE_ANON_KEY لأن الـenv بقى فيه الـpublishable
  // الجديد بينما الباندل بيبعت الـanon JWT القديم.
  let isGuest = false;
  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  if (userError || !userData?.user) {
    const jwt = decodeJwtPayload(token);
    if (jwt?.role !== "anon") return json({ error: "invalid_token" }, 401);
    isGuest = true;
  }

  let payload: {
    image_base64?: string;
    content_type?: string;
    path?: string;
    delete_path?: string;
  };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const admin = createClient(url, service, { auth: { persistSession: false } });

  // مسح صورة يتيمة: الرفع نجح والصف ما اتكتبش. بنسمح بالمسح بس لو المسار
  // شكله صح **ومفيش صف في user_feedback بيشاور عليه** — يعني عمره ما يمسح
  // صورة رسالة حقيقية.
  const deletePath = (payload.delete_path ?? "").trim();
  if (deletePath) {
    if (!PATH_RE.test(deletePath)) return json({ error: "invalid_path" }, 400);
    const { count, error: countError } = await admin
      .from("user_feedback")
      .select("id", { count: "exact", head: true })
      .eq("image_path", deletePath);
    if (countError) return json({ error: "lookup_failed", message: countError.message }, 500);
    if ((count ?? 0) > 0) return json({ error: "path_in_use" }, 409);
    const { error: removeError } = await admin.storage.from(BUCKET).remove([deletePath]);
    if (removeError) return json({ error: "delete_failed", message: removeError.message }, 500);
    return json({ deleted: true, path: deletePath });
  }

  const base64 = (payload.image_base64 ?? "").trim();
  const contentType = (payload.content_type ?? "image/jpeg").trim().toLowerCase();
  if (!base64) return json({ error: "missing_image" }, 400);
  if (!ALLOWED_TYPES.has(contentType)) return json({ error: "unsupported_type" }, 415);

  let bytes: Uint8Array;
  try {
    bytes = decodeBase64(base64);
  } catch {
    return json({ error: "invalid_base64" }, 400);
  }
  if (bytes.byteLength === 0) return json({ error: "empty_image" }, 400);
  if (bytes.byteLength > MAX_BYTES) return json({ error: "too_large" }, 413);

  const requested = (payload.path ?? "").trim();
  const path = PATH_RE.test(requested) ? requested : newPath();

  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType, upsert: false });

  if (uploadError) {
    return json({ error: "upload_failed", message: uploadError.message }, 500);
  }

  return json({ path, bytes: bytes.byteLength, content_type: contentType, guest: isGuest });
});
