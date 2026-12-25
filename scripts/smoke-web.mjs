/* global document, Element, window */
// scripts/smoke-web.mjs
//
// دخان على بناء الويب: بيفتح `dist` في كروم هيدلس ويمشي على الشاشات الرئيسية،
// ويفشل لو أي شاشة طلعت شاشة الخطأ («الشاشة ما فتحتش») أو رمى استثناء.
//
// ليه موجود: ٢٥ ديسمبر، `fontFamily: APP_FONT` (أوبجكت بدل string) وقّع شاشة
// البطل عند كل بطل، والبناء طلع أخضر والموقع نزل وهو مكسور. الاختبار ده بيمسك
// نفس النوع: شاشة بترسم شاشة خطأ بدل المحتوى.
//
// التشغيل: node scripts/smoke-web.mjs  (بعد npx expo export --platform web)
// محتاج كروم على الجهاز: CHROME_PATH أو /usr/bin/google-chrome.

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = process.argv[2] ?? "dist";
const PORT = Number(process.env.SMOKE_PORT ?? 8099);
const BASE = `http://127.0.0.1:${PORT}`;
const ERROR_BOUNDARY_TEXT = "الشاشة ما فتحتش";
const STEP_TIMEOUT = 15000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".b64": "text/plain; charset=utf-8",
};

function startServer() {
  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
      let filePath = join(ROOT, normalize(urlPath).replace(/^(\.\.[/\\])+/, ""));
      try {
        const info = await stat(filePath);
        if (info.isDirectory()) filePath = join(filePath, "index.html");
      } catch {
        filePath = join(ROOT, "index.html"); // SPA fallback
      }
      const body = await readFile(filePath);
      res.writeHead(200, { "content-type": MIME[extname(filePath)] ?? "application/octet-stream" });
      res.end(body);
    } catch (error) {
      res.writeHead(500, { "content-type": "text/plain" });
      res.end(String(error));
    }
  });
  return new Promise((resolve) => server.listen(PORT, "127.0.0.1", () => resolve(server)));
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate));
}

/** بيدوس على أول عنصر aria-label بتاعه فيه النص، أو بيرجع false. */
async function clickAria(page, needle) {
  return page.evaluate((text) => {
    const nodes = [...document.querySelectorAll("[aria-label]")];
    const hit = nodes.find((node) => (node.getAttribute("aria-label") ?? "").includes(text));
    if (!hit) return false;
    hit.click();
    return true;
  }, needle);
}

/** بيدوس على أول عنصر نصّه (لوحده) فيه النص، أو بيرجع false. */
async function clickText(page, needle) {
  return page.evaluate((text) => {
    const nodes = [...document.querySelectorAll("div,span")].filter(
      (node) => node.children.length === 0 && (node.textContent ?? "").includes(text),
    );
    const hit = nodes[0];
    if (!hit) return false;
    const target = hit.closest('[role="button"]') ?? hit.parentElement ?? hit;
    target.click();
    return true;
  }, needle);
}

/** بيفتح أول بطل من القايمة: بيجرّب أكتر من طريقة عشان القايمة بتتغيّر. */
async function clickFirstHeroCard(page) {
  return page.evaluate(() => {
    const clickable = (node) => {
      const el = node instanceof Element ? node : null;
      if (!el) return false;
      const target = el.closest('[role="button"]') ?? el.parentElement;
      if (!target) return false;
      target.click();
      return true;
    };

    // ١) كارت فيه صورة بطل جوه قايمة (role=button).
    // الصف بقى ليه ليبل «افتح بطل …» — ده الطريق الحتمي.
    const row = [...document.querySelectorAll("[aria-label]")].find((node) =>
      (node.getAttribute("aria-label") ?? "").startsWith("افتح بطل"),
    );
    if (row) {
      row.click();
      return true;
    }

    // ٢) أقرب كارت لزرار التصويت.
    const vote = [...document.querySelectorAll("[aria-label]")].find(
      (node) => (node.getAttribute("aria-label") ?? "") === "صوّت لهذا البطل",
    );
    if (vote) return clickable(vote.parentElement?.parentElement?.parentElement ?? vote);

    // ٣) أي صورة بطل في الصفحة.
    const img = document.querySelector("img");
    return img ? clickable(img) : false;
  });
}

async function screenState(page) {
  return page.evaluate((boundary) => {
    const text = document.body.innerText ?? "";
    return { boundary: text.includes(boundary), length: text.length };
  }, ERROR_BOUNDARY_TEXT);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  if (!existsSync(join(ROOT, "index.html"))) {
    console.error(`smoke: مفيش ${ROOT}/index.html — شغّل npx expo export --platform web الأول`);
    process.exit(1);
  }
  const executablePath = chromePath();
  if (!executablePath) {
    console.error("smoke: مفيش كروم. حط CHROME_PATH أو نزّل google-chrome.");
    process.exit(1);
  }

  const server = await startServer();
  const browser = await puppeteer.launch({
    executablePath,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });

  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error).slice(0, 200)));
  page.on("console", (message) => {
    const text = message.text();
    // أخطاء الشبكة (صورة أو ملف ناقص) مش أعطال شاشة — بنتجاهلها عشان الاختبار
    // مايفشلش على 404 مش مؤثر.
    if (message.type() === "error" && !text.includes("Failed to load resource")) {
      pageErrors.push(text.slice(0, 200));
    }
  });

  const results = [];
  const visit = async (name, action, expectText) => {
    pageErrors.length = 0;
    let navigated = true;
    if (action) navigated = await action();
    await sleep(2500);
    if (process.env.SMOKE_DEBUG) {
      const labels = await page.evaluate(() =>
        [...document.querySelectorAll("[aria-label]")]
          .map((node) => node.getAttribute("aria-label"))
          .slice(0, 25),
      );
      const bodyText = await page.evaluate(() =>
        (document.body.innerText ?? "").split("\n").slice(0, 14),
      );
      console.log(`[debug] ${name}: ${JSON.stringify(labels)}`);
      console.log(`[debug-text] ${name}: ${JSON.stringify(bodyText)}`);
    }
    const state = await screenState(page);
    // لو الشاشة المفروضة لازم تحتوي على نص معيّن، نتأكد إننا وصلناها فعلاً —
    // وإلا النتيجة «اتخطّت» مش «نجحت» (نجاح كاذب أسوأ من فشل).
    const landed = expectText
      ? await page.evaluate((text) => (document.body.innerText ?? "").includes(text), expectText)
      : true;
    const failed = state.boundary || pageErrors.length > 0;
    // «مالقيش العنصر» مش فشل شاشة — الشاشة نفسها ممكن تكون سليمة والمحدّد هو
    // اللي اتغيّر. بنسجّلها SKIP، والفشل الحقيقي هو شاشة خطأ أو استثناء.
    results.push({
      name,
      navigated,
      boundary: state.boundary,
      errors: [...pageErrors],
      // شاشة الخطأ فشل مهما كان الوصول: الشاشة اللي بتقع مش بتعرض المحتوى
      // اللي بنستناه، فلو عالجنا «ماوصلناش» كتخطّي هنخفي العطل نفسه.
      ok: state.boundary || pageErrors.length > 0 ? false : navigated && landed ? !failed : null,
    });
    // رجوع للرئيسية بين الشاشات: بنضغط تاب الرئيسية لو موجود.
    return results[results.length - 1];
  };

  const home = async () => {
    await clickAria(page, "الرئيسية");
    await sleep(900);
  };

  try {
    await page.goto(BASE, { waitUntil: "networkidle2", timeout: STEP_TIMEOUT * 2 });
    // التطبيق بيرسم الهيكل الأول وبعدين التابات: بنستنى تاب «الأدوات» يظهر
    // قبل ما نبدأ نضغط، وإلا الاختبار بيقيس لودينج مش شاشة.
    // لو التاب مش ظهر في الوقت، اللوج لازم يقول إيه اللي كان على الشاشة
    // بدل ما يرمي Timeout صامت (حصل في CI على رَنر أبطأ: ٣٠ ثانية ماحصلش فيها
    // تاب الأدوات، ومفيش ولا سطر بيقول الشاشة كانت إيه).
    try {
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll("[aria-label]")].some(
            (node) => node.getAttribute("aria-label") === "الأدوات",
          ),
        { timeout: 30000 },
      );
    } catch (error) {
      const onScreen = await page
        .evaluate(async () => {
          const scripts = [...document.scripts].map((node) => node.src).filter(Boolean);
          const statuses = [];
          for (const src of scripts) {
            try {
              const res = await fetch(src, { method: "HEAD" });
              statuses.push(`${res.status} ${src.split("/").pop()}`);
            } catch (error) {
              statuses.push(`ERR ${src.split("/").pop()} ${String(error).slice(0, 60)}`);
            }
          }
          return {
            text: (document.body.innerText || "").slice(0, 400),
            html: (document.body.innerHTML || "").slice(0, 300),
            ariaLabels: [...document.querySelectorAll("[aria-label]")]
              .map((node) => node.getAttribute("aria-label"))
              .slice(0, 20),
            rootChildren: document.querySelector("#root")?.children.length ?? -1,
            scripts: statuses,
          };
        })
        .catch((error) => ({ evalError: String(error).slice(0, 200) }));
      console.error(
        "smoke: تاب الأدوات مش ظهر في ٣٠ ثانية. اللي كان على الشاشة:",
        onScreen,
        "pageErrors:",
        pageErrors.slice(0, 5),
      );
      throw error;
    }
    await visit("الرئيسية (home)", null);

    // تاب الأدوات وكل أداة جواه.
    await visit("الأدوات (tools tab)", () => clickAria(page, "الأدوات"));
    const tools = [
      "كونتر الهيرو",
      "كونتر التيم",
      "المواجهة",
      "كونتر المعدات",
      "مقارنة البيلدات",
      "محاكي البيلد",
      "حاسبة الأركانا",
    ];
    for (const tool of tools) {
      await visit(`أداة: ${tool}`, async () => {
        const opened = await clickAria(page, tool);
        return opened;
      });
      await clickAria(page, "رجوع");
      await sleep(700);
    }

    // الأبطال → تفاصيل بطل (الشاشة اللي وقعت النهاردة).
    await home();
    await visit("الأبطال (heroes list)", () => clickAria(page, "الأبطال —"));
    await visit("تفاصيل بطل (hero detail)", () => clickFirstHeroCard(page), "بناء المعدات");
    await clickAria(page, "رجوع");
    await sleep(700);

    // المعدات والتعويذات من الرئيسية.
    await home();
    await visit("المعدات (items)", () => clickAria(page, "المعدات —"));
    await home();
    await visit("التعويذات (spells)", () => clickAria(page, "التعويذات —"));

    // التير ليست والتحديثات من «استكشف المزيد».
    await home();
    const explore = await clickAria(page, "عرض المزيد");
    await sleep(1200);
    await visit("استكشف المزيد (explore)", async () => explore);
    await visit("تير ليست (tier list)", () => clickAria(page, "تير ليست"));
    await clickAria(page, "رجوع");
    await sleep(700);
    await visit("التحديثات والباتشات (updates)", () => clickAria(page, "التحديثات والباتشات"));
    await clickAria(page, "رجوع");
    await sleep(700);
    await visit("الأركانا (arcana)", () => clickAria(page, "الأركانا"));
  } finally {
    await browser.close();
    server.close();
  }

  const width = Math.max(...results.map((row) => row.name.length));
  let failed = 0;
  let skipped = 0;
  for (const row of results) {
    if (row.ok === null) {
      skipped += 1;
      console.log(`SKIP  ${row.name.padEnd(width)} ← ماوصلناش للشاشة (محدّد/توقيت)`);
      continue;
    }
    const status = row.ok ? "PASS" : "FAIL";
    if (!row.ok) failed += 1;
    const reason = row.ok
      ? ""
      : row.boundary
        ? " ← شاشة الخطأ («الشاشة ما فتحتش»)"
        : ` ← ${row.errors[0] ?? "خطأ غير معروف"}`;
    console.log(`${status}  ${row.name.padEnd(width)}${reason}`);
  }
  const counted = results.length - skipped;
  console.log(`\n${counted - failed}/${counted} شاشة سليمة${skipped ? ` · ${skipped} اتخطّت` : ""}`);
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error("smoke: فشل التشغيل —", error);
  process.exit(1);
});
