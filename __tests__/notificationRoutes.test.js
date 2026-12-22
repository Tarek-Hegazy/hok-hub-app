// كل إشعار لازم يوصل لمكان حقيقي: النص واضح، والوجهة معروفة، والشاشة موجودة
// فعلًا في التطبيق. الاختبار ده بيمشي على كل رسائل التذكير اليومي + أشكال
// الوجهات اللي السيرفر ولوحة الأدمن بيبعتها.
const fs = require("fs");
const path = require("path");

const {
  fallbackTargetForKind,
  resolveNotificationTarget,
} = require("../src/lib/notificationRoutes");
const words = require("../src/data/notifications-words.json");

const readSource = (relativePath) =>
  fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");

const routesIn = (relativePath) =>
  new Set([...readSource(relativePath).matchAll(/name="([^"]+)"/g)].map((match) => match[1]));

const stackRoutes = routesIn("src/navigation/StackNavigator.tsx");
const tabRoutes = routesIn("src/navigation/TabNavigator.tsx");

// نفس منطق dailyReminder: الرسالة اللي بتحتاج اختيار بتبني وجهتها من معرّف
// العنصر، مش من الحقل الثابت في المكتبة.
const PICK_KINDS = ["hero", "item", "arcana", "spell"];

function pickKindOf(message) {
  if (message.needsPick) return message.needsPick;
  const text = `${message.title} ${message.body}`;
  const match = text.match(/\{(hero|item|arcana|spell)\}/i);
  return match ? match[1].toLowerCase() : null;
}

function effectiveDeeplink(message) {
  const kind = pickKindOf(message);
  if (kind === "hero") return "hero/312";
  if (kind === "item") return "item/39";
  if (kind === "arcana") return "EmblemsList";
  if (kind === "spell") return "SpellsList";
  return message.route;
}

const allMessages = Object.entries(words.sections).flatMap(([section, value]) =>
  value.messages.map((message) => ({ section, message })),
);

// الوجهات اللي الأدمن بيبعتها من لوحة الإرسال (AdminPushScreen) واللي
// التريجرز بتستخدمها على السيرفر.
const ADMIN_DESTINATIONS = [
  "HeroesList",
  "hero/312",
  "ItemsList",
  "item/39",
  "EmblemsList",
  "SpellsList",
  "الفرق",
  "RedeemCodes",
  "BuildCompare",
  "TierList",
  "HeroRanking",
  "Updates",
  "Community",
  "الشحن",
];

// الأنواع العشرة اللي في التفضيلات + وجهة نموذجية لكل نوع.
const KIND_DESTINATIONS = {
  teamMessages: "الفرق",
  teamRequests: "Community",
  events: "Community",
  codes: "RedeemCodes",
  partners: "الشحن",
  tournaments: "LiveTournament",
  heroes: "hero/312",
  items: "item/39",
  emblems: "EmblemsList",
  spells: "SpellsList",
};

function expectKnownRoute(deeplink) {
  const target = resolveNotificationTarget(deeplink);
  expect({ deeplink, resolved: target !== null }).toEqual({ deeplink, resolved: true });
  const known = target.kind === "tab" ? tabRoutes : stackRoutes;
  expect({ deeplink, route: target.route, exists: known.has(target.route) }).toEqual({
    deeplink,
    route: target.route,
    exists: true,
  });
  return target;
}

describe("وجهات إشعارات التذكير اليومي", () => {
  test("فيه رسائل ومكتبة الرسائل مقروءة", () => {
    expect(allMessages.length).toBeGreaterThan(50);
  });

  test("كل رسالة بتفتح شاشة موجودة فعلًا في التطبيق", () => {
    const broken = allMessages
      .filter(({ message }) => resolveNotificationTarget(effectiveDeeplink(message)) === null)
      .map(({ message }) => message.id);
    expect(broken).toEqual([]);

    const unknown = allMessages
      .map(({ message }) => {
        const target = resolveNotificationTarget(effectiveDeeplink(message));
        const known = target.kind === "tab" ? tabRoutes : stackRoutes;
        return known.has(target.route) ? null : `${message.id} -> ${target.route}`;
      })
      .filter(Boolean);
    expect(unknown).toEqual([]);
  });

  test("أي رسالة فيها اسم بطل/معدة/أركانا/تعويذة معاها كلمة توضّح نوعه", () => {
    const nouns = {
      hero: ["بطل", "أبطال"],
      item: ["معدة", "معدات"],
      arcana: ["أركانا"],
      spell: ["تعويذة", "تعويذات"],
    };
    const vague = allMessages
      .filter(({ message }) => {
        const kind = pickKindOf(message);
        if (!kind || !PICK_KINDS.includes(kind)) return false;
        const text = `${message.title} ${message.body}`;
        return !nouns[kind].some((noun) => text.includes(noun));
      })
      .map(({ message }) => message.id);
    expect(vague).toEqual([]);
  });

  test("الرسائل محترمة حدود الطول المعلنة", () => {
    const placeholder = "XXXXXXXXXXXX";
    const tooLong = allMessages
      .filter(({ message }) => {
        const title = message.title.replace(/\{(hero|item|arcana|spell)\}/gi, placeholder);
        const body = message.body.replace(/\{(hero|item|arcana|spell)\}/gi, placeholder);
        return title.length > words.limits.titleMaxChars || body.length > words.limits.bodyMaxChars;
      })
      .map(({ message }) => message.id);
    expect(tooLong).toEqual([]);
  });
});

describe("وجهات إشعارات السيرفر", () => {
  test("إشعار «بطل جديد» بيفتح صفحة البطل بالمعرّف", () => {
    // ده الشكل اللي تريجر hero_push بيبعته فعلًا.
    expect(resolveNotificationTarget("HeroDetail?heroId=312")).toEqual({
      kind: "stack",
      route: "HeroDetail",
      params: { heroId: "312" },
    });
    expect(resolveNotificationTarget("hokhub://HeroDetail?heroId=312")).toEqual({
      kind: "stack",
      route: "HeroDetail",
      params: { heroId: "312" },
    });
  });

  test("صفحة بطل من غير معرّف بتفتح القايمة بدل شاشة فاضية", () => {
    expect(resolveNotificationTarget("HeroDetail")).toEqual({
      kind: "stack",
      route: "HeroesList",
    });
  });

  test("كل وجهة بيبعتها الأدمن معروفة وشاشتها موجودة", () => {
    for (const deeplink of ADMIN_DESTINATIONS) expectKnownRoute(deeplink);
  });

  test("كل نوع إشعار من الأنواع العشرة ليه وجهة شغالة", () => {
    for (const deeplink of Object.values(KIND_DESTINATIONS)) expectKnownRoute(deeplink);
  });

  test("الأنواع في التفضيلات هي نفسها اللي في الاختبار", () => {
    const source = readSource("src/lib/notificationPrefs.ts");
    const start = source.indexOf("NOTIFICATION_KINDS");
    const block = source.slice(start, source.indexOf("];", start));
    const kinds = [...block.matchAll(/key:\s*"([a-zA-Z]+)"/g)].map((match) => match[1]);
    expect(kinds.sort()).toEqual(Object.keys(KIND_DESTINATIONS).sort());
  });

  test("كل deeplink مكتوب في Edge Functions معروف", () => {
    const functionsDir = path.join(__dirname, "..", "supabase", "functions");
    const files = fs
      .readdirSync(functionsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(functionsDir, entry.name, "index.ts"))
      .filter((file) => fs.existsSync(file));

    const found = new Set();
    for (const file of files) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/deeplink\s*[:=]\s*[`"]([^`"]+)[`"]/g)) {
        // القيم المبنية زي team/${id} بتتحول لمعرّف ثابت للاختبار.
        found.add(match[1].replace(/\$\{[^}]+\}/g, "1"));
      }
    }
    expect(found.size).toBeGreaterThan(3);
    for (const deeplink of found) {
      if (!deeplink.trim()) continue;
      expectKnownRoute(deeplink);
    }
  });

  test("أي نوع إشعار من غير وجهة بيفتح وجهة مفيدة مش سكوت", () => {
    for (const kind of [...Object.keys(KIND_DESTINATIONS), "team_messages", "unknown-kind", ""]) {
      const target = fallbackTargetForKind(kind);
      const known = target.kind === "tab" ? tabRoutes : stackRoutes;
      expect({ kind, route: target.route, exists: known.has(target.route) }).toEqual({
        kind,
        route: target.route,
        exists: true,
      });
    }
    // الأنواع اللي ليها شاشة واضحة بتفتحها، والباقي الرئيسية.
    expect(fallbackTargetForKind("team_messages")).toEqual({ kind: "tab", route: "الفرق" });
    expect(fallbackTargetForKind("teamRequests")).toEqual({ kind: "tab", route: "الفرق" });
    expect(fallbackTargetForKind("tournaments")).toEqual({
      kind: "stack",
      route: "LiveTournament",
    });
    expect(fallbackTargetForKind(undefined)).toEqual({ kind: "tab", route: "الرئيسية" });
  });

  test("رسائل الفرق في مكتبة التذكير بتفتح شاشة الفرق", () => {
    const teams = words.sections.teams.messages;
    expect(teams.length).toBeGreaterThan(0);
    for (const message of teams) {
      const target = expectKnownRoute(message.route);
      expect(target).toEqual({ kind: "tab", route: "الفرق" });
    }
  });

  test("الوجهة المجهولة بترجع null بدل ما تضيع في صمت", () => {
    expect(resolveNotificationTarget("something-random")).toBeNull();
    expect(resolveNotificationTarget("")).toBeNull();
    expect(resolveNotificationTarget(null)).toBeNull();
  });
});
