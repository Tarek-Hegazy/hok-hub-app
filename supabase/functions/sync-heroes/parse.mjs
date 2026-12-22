// supabase/functions/sync-heroes/parse.mjs
//
// قارئ صفحات hokstats.gg — HTML ثابت، من غير أي API.
// المصدر العام الوحيد اللي بيوصل للبيانات الأساسية من غير تجاوز حماية تقنية.
// الدالة دي نقيّة (مفيش شبكة ولا كتابة): بتاخد HTML وبترجّع بيانات منظّمة،
// وعشان كده ليها اختبار محلي بـ node (sync/test_parse.mjs).

const ENTITIES = {
  "&amp;": "&",
  "&#39;": "'",
  "&#x27;": "'",
  "&apos;": "'",
  "&quot;": '"',
  "&lt;": "<",
  "&gt;": ">",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
};

export function decodeEntities(value) {
  return String(value ?? "").replace(/&(?:amp|#39|#x27|apos|quot|lt|gt|nbsp|mdash|ndash|hellip);/g, (m) => ENTITIES[m] ?? m);
}

function jsonLdBlocks(html) {
  const blocks = [];
  const re = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
  let match;
  while ((match = re.exec(html))) {
    try {
      blocks.push(JSON.parse(match[1]));
    } catch {
      // بلوك مش JSON صالح: نتخطاه بدل ما نفشل السحب كله.
    }
  }
  return blocks;
}

const CARD_RE =
  /<div data-ad-result[^>]*data-roles="([^"]*)"[^>]*data-name="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g;

/**
 * صفحة الفهرس /heroes/: كروت الأبطال (كل الليستة) + عدّاد ItemList في JSON-LD.
 * الكروت فيها الاسم والمسار والتير وصورة البورتريه؛ الـJSON-LD بيدّي العدد المعلن.
 * @returns {{count:number, declared:number, heroes:{name:string, slug:string, tier:string|null, lanes:string[], imageUrl:string|null}[]}}
 */
export function parseHeroIndex(html) {
  const heroes = [];
  const seen = new Set();
  let match;
  CARD_RE.lastIndex = 0;
  while ((match = CARD_RE.exec(html))) {
    const slug = decodeEntities(match[2]).trim();
    const card = match[3] ?? "";
    if (!slug || seen.has(slug)) continue;

    let lanes = [];
    try {
      const parsed = JSON.parse(decodeEntities(match[1]));
      if (Array.isArray(parsed)) lanes = parsed.map((l) => String(l).trim()).filter(Boolean);
    } catch {
      lanes = [];
    }

    const name =
      decodeEntities(/<span[^>]*class="[^"]*text-\[15px\][^"]*"[^>]*>([^<]+)<\/span>/.exec(card)?.[1] ?? "").trim() ||
      decodeEntities(/alt="([^"]*)"/.exec(card)?.[1] ?? "").trim() ||
      slug;
    const tier =
      /data-christmas-tier="([SABC])"/.exec(card)?.[1] ??
      /\btier-([sabc])\b/.exec(card)?.[1]?.toUpperCase() ??
      null;
    const imageUrl = /<img[^>]*src="(https?:\/\/[^"]+)"/.exec(card)?.[1] ?? null;

    seen.add(slug);
    heroes.push({ name, slug, tier, lanes, imageUrl });
  }

  const list = jsonLdBlocks(html).find(
    (b) => b && b.mainEntity && Array.isArray(b.mainEntity.itemListElement),
  );
  const declared = Number(list?.mainEntity?.numberOfItems) || heroes.length;

  return { count: heroes.length, declared, heroes };
}

const SKILL_RE =
  /data-hero-skill-icon[^>]*>([^<]*)<img[^>]*src="([^"]*)"[\s\S]{0,600}?<span[^>]*>([^<]+)<\/span><span[^>]*>([^<]+)<\/span><\/div><p[^>]*>([\s\S]*?)<\/p>/g;

const SKILL_KINDS = { P: "passive", "1": "skill1", "2": "skill2", "3": "skill3", U: "ultimate" };

/**
 * صفحة بطل واحدة: الاسم، اللقب الصيني، الدور، المسار، التير، الصورة، المهارات.
 * البيانات الأساسية بتتقرأ من JSON-LD (Article + FAQ) لأنها أثبت من الماركب،
 * والمهارات من كروت المهارات في الصفحة.
 */
export function parseHeroPage(html, slug) {
  const blocks = jsonLdBlocks(html);
  const article = blocks.find((b) => b && b["@type"] === "Article") ?? null;
  const faq = blocks.find((b) => b && b["@type"] === "FAQPage") ?? null;
  const crumbs = blocks.find((b) => b && b["@type"] === "BreadcrumbList") ?? null;

  const character = article?.about?.character ?? null;
  const name =
    decodeEntities(character?.name ?? "").trim() ||
    decodeEntities(crumbs?.itemListElement?.at(-1)?.name ?? "").trim() ||
    slug;

  const alternate = Array.isArray(character?.alternateName) ? character.alternateName : [];
  const nameZh = alternate.find((alt) => /[\u3400-\u9FFF]/.test(String(alt))) ?? null;

  const description = decodeEntities(article?.description ?? "");
  // مثال: "Zilong (Season 16, B tier, Jungle, Fighter/Assassin) in Honor of Kings."
  const facts = /\(Season\s+(\d+),\s*([SABC])\s*tier,\s*([^,]+),\s*([^)]+)\)/.exec(description);

  let season = facts ? Number(facts[1]) : null;
  let tier = facts ? facts[2] : null;
  let lane = facts ? facts[3].trim() : null;
  let roles = facts ? facts[4].split("/").map((r) => r.trim()).filter(Boolean) : [];

  // احتياطي: أسئلة FAQ فيها الدور والمسار لو الوصف اتغيّر شكله.
  if (faq && Array.isArray(faq.mainEntity)) {
    for (const q of faq.mainEntity) {
      const question = decodeEntities(q?.name ?? "");
      const answer = decodeEntities(q?.acceptedAnswer?.text ?? "");
      const roleAnswer = /is an? ([A-Za-z/ ]+) who is typically played in the ([A-Za-z ]+) position/.exec(answer);
      if (roleAnswer) {
        if (!roles.length) roles = roleAnswer[1].split("/").map((r) => r.trim()).filter(Boolean);
        if (!lane) lane = roleAnswer[2].trim();
      }
      if (!lane && /which lane|what lane|position/i.test(question) && answer) lane = answer;
    }
  }

  const skills = [];
  let match;
  SKILL_RE.lastIndex = 0;
  while ((match = SKILL_RE.exec(html))) {
    const kind = SKILL_KINDS[(match[1] ?? "").trim().toUpperCase()] ?? null;
    if (!kind) continue;
    skills.push({
      kind,
      name: decodeEntities(match[4]).trim(),
      description: decodeEntities(match[5]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      iconUrl: match[2] || null,
    });
  }

  return {
    slug,
    name,
    nameZh,
    season,
    tier,
    lane,
    roles,
    imageUrl: article?.image ?? null,
    sourceUpdatedAt: article?.dateModified ?? null,
    skills,
  };
}
