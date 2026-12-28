#!/usr/bin/env node
// scripts/check-native-modules.mjs
//
// حماية من كراش الفتح بعد أوتا: الأوتا (EAS Update) بتغيّر JavaScript بس —
// مابتقدرش تضيف موديول نيتيف. فلو الباندل بيستورد موديول نيتيف استاتيك
// (import ثابت أو require في أول الملف) والموديول مش موجود في الـAPK المثبّت،
// التطبيق بيموت وقت تحميل الباندل قبل أي شاشة:
//   TurboModuleRegistry.getEnforcing(...) → "main" has not been registered
// وexpo-updates بيرجع للباندل المدمج، فالمستخدم يشوف النسخة القديمة كأن
// التحديث «اتلغى». ده اللي حصل ٢٦ ديسمبر ٢٠٢٦ مع react-native-view-shot.
//
// الفحص:
//   ١) كل موديول نيتيف (فيه فولدر android/ أو ios/ في node_modules) بيتستورد
//      استاتيك لازم يكون في scripts/apk-native-modules.json (موديولات الـAPK).
//   ٢) موديول نيتيف مش في الـAPK وبيتحمّل بالطلب (require جوه دالة/try) مسموح،
//      بس بيتطبع في اللوج كتذكير إنه محتاج بيلد لو اتستورد استاتيك.
//
// بعد أي بيلد APK جديد: زوّد اسم الموديولات الجديدة في apk-native-modules.json
// وارفع apkVersionCode.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const deps = Object.keys(pkg.dependencies ?? {});
const apk = JSON.parse(readFileSync(join(root, "scripts/apk-native-modules.json"), "utf8"));
const apkModules = new Set(apk.modules ?? []);

/** كل ملفات الكود اللي بتتحمّل عند الفتح. */
function sourceFiles() {
  const out = ["App.tsx", "index.ts"].map((f) => join(root, f)).filter(existsSync);
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if ([".ts", ".tsx", ".js", ".jsx"].includes(extname(full))) out.push(full);
    }
  };
  if (existsSync(join(root, "src"))) walk(join(root, "src"));
  return out;
}

/** اسم الباكدج من مسار استيراد ("expo-font/build/x" → "expo-font"). */
function packageOf(spec) {
  if (!spec || spec.startsWith(".") || spec.startsWith("/")) return null;
  const parts = spec.split("/");
  return spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

const STATIC_FROM = /from\s+["']([^"']+)["']/g;
/** استيراد بمجرد الأثر: import "pkg"; — مابيتكتبش فيه from فكان بيفلت. */
const STATIC_SIDE_EFFECT = /^\s*import\s+["']([^"']+)["']/gm;
const STATIC_REQUIRE = /^require\(\s*["']([^"']+)["']\s*\)/gm;

/** package → ملفات الاستيراد الاستاتيك. */
const staticImports = new Map();
for (const file of sourceFiles()) {
  const text = readFileSync(file, "utf8");
  const rel = file.slice(root.length + 1);
  for (const re of [STATIC_FROM, STATIC_SIDE_EFFECT, STATIC_REQUIRE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      const name = packageOf(m[1]);
      if (!name || !deps.includes(name)) continue;
      if (!staticImports.has(name)) staticImports.set(name, new Set());
      staticImports.get(name).add(rel);
    }
  }
}

const isNative = (name) =>
  existsSync(join(root, "node_modules", name, "android")) ||
  existsSync(join(root, "node_modules", name, "ios"));

const errors = [];
const lazy = [];

for (const dep of deps) {
  if (!isNative(dep)) continue;
  const files = staticImports.get(dep);
  if (files && files.size > 0) {
    if (!apkModules.has(dep)) {
      errors.push(
        `${dep}: موديول نيتيف بيتستورد استاتيك ومش موجود في الـAPK (versionCode ${apk.apkVersionCode})\n    الملفات: ${[...files].join(", ")}`,
      );
    }
  } else if (!apkModules.has(dep)) {
    lazy.push(dep);
  }
}

if (lazy.length > 0) {
  console.log(`ℹ️ موديولات نيتيف مش في الـAPK وبتتحمّل بالطلب (مسموح): ${lazy.join(", ")}`);
}

if (errors.length > 0) {
  console.error("::error title=Native module not in the installed APK::");
  console.error(
    "باندل الأوتا بيستورد موديول نيتيف مش موجود في الباينري — التطبيق هيموت عند الفتح.",
  );
  console.error("الحل: إما بيلد APK جديد (وزوّد الموديول في scripts/apk-native-modules.json)،");
  console.error("أو حمّل الموديول بالطلب جوه try/catch (require جوه دالة) زي src/share/capture.ts.");
  for (const e of errors) console.error(`  ✖ ${e}`);
  process.exit(1);
}

console.log(
  `✅ فحص موديولات النيتيف: كل استيراد استاتيك موجود في الـAPK (versionCode ${apk.apkVersionCode}).`,
);
