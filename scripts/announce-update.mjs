#!/usr/bin/env node
// scripts/announce-update.mjs
//
// أمر واحد لإطلاق إشعار تحديث بعد الأوتا:
//
//   node scripts/announce-update.mjs \
//     --version 1.4.0 \
//     --title "دليل اللاعب وصل" \
//     --point "3 أدلة كاملة: البوسز والمبتدئين وأبطال تبدأ بيهم" \
//     --point "خطة الماتش من 0 لـ20 دقيقة"
//
// بيسجّل الصف في app_updates (لو مش متسجل) وبيبعت الإشعار لكل الأجهزة.
// لو الإصدار اتبعت قبل كدا بيرفض يبعت تاني إلا لو زوّدت --resend.
//
// المفاتيح من env (مش من الريبو):
//   SUPABASE_URL=https://<project>.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY=...   (Project settings → API → service_role)
//
// تقدر تحطهم في .env.local في جذر المشروع، السكربت بيقراه لو موجود.

import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key]) continue;
    process.env[key] = rawValue.replace(/^["']|["']$/g, "");
  }
}

loadEnvFile(path.join(root, ".env.local"));
loadEnvFile(path.join(root, ".env"));

const args = process.argv.slice(2);
const flags = { point: [] };
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (!arg.startsWith("--")) continue;
  const key = arg.slice(2);
  const next = args[i + 1];
  const value = next && !next.startsWith("--") ? ((i += 1), next) : "true";
  if (key === "point") flags.point.push(value);
  else flags[key] = value;
}

const version = (flags.version ?? "").trim();
const title = (flags.title ?? "").trim();
const points = flags.point.map((point) => point.trim()).filter(Boolean);

if (!version || !title) {
  console.error(
    'الاستخدام: node scripts/announce-update.mjs --version 1.4.0 --title "عنوان الإشعار" --point "نقطة" [--point "نقطة تانية"] [--resend]',
  );
  process.exit(1);
}

const url = (process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!url || !key) {
  console.error("محتاج SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY في البيئة أو في .env.local");
  process.exit(1);
}

const response = await fetch(`${url}/functions/v1/app-update-push`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${key}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    version,
    title,
    points,
    deeplink: flags.deeplink ?? "Updates",
    resend: flags.resend === "true",
  }),
});

const text = await response.text();
let parsed = null;
try {
  parsed = JSON.parse(text);
} catch {
  parsed = null;
}

if (!response.ok) {
  console.error(`فشل الإرسال (${response.status}): ${parsed?.error ?? text}`);
  process.exit(1);
}

if (parsed?.skipped === "already_sent") {
  console.log(
    `الإصدار ${version} اتبعت قبل كدا — مفيش إشعار جديد. لو عايز تبعته تاني زوّد --resend.`,
  );
} else {
  console.log(
    `تم: الإصدار ${version} — أجهزة ${parsed?.devices ?? 0}، وصل ${parsed?.sent ?? 0}، فشل ${parsed?.failed ?? 0}.`,
  );
}
