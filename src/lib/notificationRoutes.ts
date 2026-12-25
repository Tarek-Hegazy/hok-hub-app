// src/lib/notificationRoutes.ts
//
// تحويل وجهة الإشعار (اللي الأدمن بيكتبها في لوحة الإرسال) لشاشة حقيقية في
// التطبيق. السبب: الحقل نص حر، فمرة يتكتب "hokhub://ItemsList" ومرة "المعدات"
// ومرة "ItemsList" — والإشعار اللي مالوش وجهة معروفة كان بيضغط عليه المستخدم
// ومفيش حاجة بتحصل. هنا بنقبل كل الأشكال دي، واللي مش معروف بيرجع null.

export type NotificationTarget =
  | { kind: "stack"; route: string; params?: Record<string, string> }
  | { kind: "tab"; route: string; params?: Record<string, string> };

type Entry = { target: NotificationTarget; aliases: string[] };

const ENTRIES: Entry[] = [
  // شاشات الـStack
  {
    target: { kind: "stack", route: "HeroesList" },
    aliases: ["heroes", "heroeslist", "الأبطال", "الابطال"],
  },
  {
    target: { kind: "stack", route: "ItemsList" },
    aliases: ["items", "itemslist", "equipment", "المعدات", "معدات"],
  },
  {
    target: { kind: "stack", route: "SpellsList" },
    aliases: ["spells", "spellslist", "التعويذات", "تعويذات", "تعويذة", "التعويذة"],
  },
  {
    target: { kind: "stack", route: "EmblemsList" },
    aliases: ["emblems", "emblemslist", "arcana", "الأركانا", "الاركانا", "اركانا", "أركانا"],
  },
  {
    target: { kind: "stack", route: "TierList" },
    aliases: ["tier", "tierlist", "تير", "تيرليست", "تير ليست"],
  },
  {
    target: { kind: "stack", route: "RedeemCodes" },
    aliases: [
      "codes",
      "redeemcodes",
      "redeem",
      "الأكواد",
      "الاكواد",
      "أكواد",
      "اكواد",
      "أكواد الاسترداد",
    ],
  },
  {
    target: { kind: "stack", route: "BuildCompare" },
    aliases: ["compare", "buildcompare", "مقارنة البيلد", "مقارنة البيلدات", "قارن البيلد"],
  },
  { target: { kind: "stack", route: "Updates" }, aliases: ["updates", "feed", "التحديثات"] },
  { target: { kind: "stack", route: "About" }, aliases: ["about", "عن التطبيق"] },
  { target: { kind: "stack", route: "Contact" }, aliases: ["contact", "تواصل", "تواصل معنا"] },
  { target: { kind: "stack", route: "Suggestions" }, aliases: ["suggestions", "الاقتراحات"] },
  {
    target: { kind: "stack", route: "NotificationsSettings" },
    aliases: ["notifications", "notificationssettings", "الإشعارات", "الاشعارات"],
  },
  {
    target: { kind: "stack", route: "HeroRanking" },
    aliases: ["ranking", "heroranking", "ترتيب الأبطال"],
  },
  // البطولات والبث المباشر: نوع الإشعار «tournaments» كان بيتبعت بوجهة
  // LiveTournament اللي مكانتش معروفة هنا، فالضغط كان بيضيع في صمت.
  {
    target: { kind: "stack", route: "LiveTournament" },
    aliases: [
      "livetournament",
      "tournament",
      "tournaments",
      "stream",
      "live",
      "البطولات",
      "بطولة",
      "بث مباشر",
      "البث المباشر",
    ],
  },
  {
    target: { kind: "stack", route: "TopUpSites" },
    aliases: ["topupsites", "topup", "officialtopup", "مواقع الشحن", "الشحن الرسمي"],
  },
  {
    target: { kind: "stack", route: "FreeScreen" },
    aliases: ["freescreen", "free", "rewards", "الهدايا", "المجاني"],
  },
  {
    target: { kind: "stack", route: "PrivacyPolicy" },
    aliases: ["privacypolicy", "privacy", "سياسة الخصوصية"],
  },
  {
    target: { kind: "stack", route: "TermsOfService" },
    aliases: ["termsofservice", "terms", "الشروط والأحكام", "الشروط"],
  },
  // تابات
  { target: { kind: "tab", route: "Community" }, aliases: ["community", "المجتمع"] },
  // أسماء التابات الحقيقية في TabNavigator — "Teams"/"Home" مش موجودين.
  { target: { kind: "tab", route: "الفرق" }, aliases: ["teams", "الفرق"] },
  // الشحن بقى شاشة في الستاك (التاب بقى «الأدوات»).
  {
    target: { kind: "stack", route: "Store" },
    aliases: ["charge", "store", "شحن", "الشحن"],
  },
  { target: { kind: "tab", route: "الرئيسية" }, aliases: ["home", "tabs", "الرئيسية"] },
  // تاب «الحساب» في الشريط السفلي (ProfileScreen) — الاسم الحقيقي في TabNavigator.
  {
    target: { kind: "tab", route: "الحساب" },
    aliases: ["account", "profile", "myaccount", "الحساب", "حسابي", "الملف الشخصي"],
  },
];

/** بيقرا باراميتر من كويري الوجهة (بدون URLSearchParams عشان المتاح على RN). */
function readQueryParam(query: string, names: string[]): string | null {
  if (!query) return null;
  for (const pair of query.split("&")) {
    const index = pair.indexOf("=");
    if (index <= 0) continue;
    const key = decodeURIComponent(pair.slice(0, index)).trim().toLowerCase();
    if (!names.includes(key)) continue;
    const value = decodeURIComponent(pair.slice(index + 1)).trim();
    if (value) return value;
  }
  return null;
}

/** بياخد القيمة زي ما جت من الإشعار ويرجّع الوجهة، أو null لو مش معروفة. */
export function resolveNotificationTarget(raw: unknown): NotificationTarget | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim();
  if (!value) return null;
  // hokhub://ItemsList?x=1#y  →  itemslist
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  // الكويري بيتقرا قبل ما نشيله: إشعار البطل الجديد بييجي بالشكل
  // HeroDetail?heroId=312، وكان بيتحوّل لـ«herodetail» اللي مالوش وجهة،
  // فالضغط كان بيضيع في صمت.
  const query = value.split("#")[0].split("?")[1] ?? "";
  value = value.split("?")[0].split("#")[0];
  value = value.replace(/^\/+/, "").replace(/\/+$/, "");
  // «بطل معيّن» / «معدة معيّنة»: الوجهة بتيجي مع معرّف — hero/507 أو item/39
  // أو «بطل 507». لازم نتشيك قبل تقسيم المقاطع، لأن التقسيم بياخد آخر جزء بس
  // واللي ساعتها هيبقى الرقم لوحده.
  const withId =
    /^(hero|heroes|herodetail|بطل|الأبطال|ابطال|item|items|equipment|equipmentdetail|معدة|معدات|المعدات|team|teams|teamdetail|فريق|الفرق)[\s/:-]+([0-9a-f-]{1,40})$/i.exec(
      value,
    );
  if (withId) {
    const id = withId[2];
    const name = withId[1];
    if (/team|فريق|الفرق/i.test(name)) {
      return { kind: "stack", route: "TeamDetail", params: { teamId: id } };
    }
    if (/hero|بطل|ابطال|الأبطال/i.test(name)) {
      return { kind: "stack", route: "HeroDetail", params: { heroId: id } };
    }
    return { kind: "stack", route: "EquipmentDetail", params: { itemId: id } };
  }
  // "mainapp/itemslist" → "itemslist"
  const segments = value.split("/").filter(Boolean);
  if (segments.length) value = segments[segments.length - 1];
  const key = value.toLowerCase().replace(/[\s_-]+/g, "");
  const keyWithSpaces = value.toLowerCase();
  // شاشات التفاصيل اللي بتيجي بمعرّف في الكويري (HeroDetail?heroId=312).
  if (key === "herodetail" || key === "hero") {
    const heroId = readQueryParam(query, ["heroid", "id"]);
    if (heroId) return { kind: "stack", route: "HeroDetail", params: { heroId } };
    // من غير معرّف: القايمة أنفع من شاشة فاضية.
    return { kind: "stack", route: "HeroesList" };
  }
  if (key === "equipmentdetail" || key === "itemdetail") {
    const itemId = readQueryParam(query, ["itemid", "equipmentid", "id"]);
    if (itemId) return { kind: "stack", route: "EquipmentDetail", params: { itemId } };
    return { kind: "stack", route: "ItemsList" };
  }
  if (key === "teamdetail") {
    const teamId = readQueryParam(query, ["teamid", "id"]);
    if (teamId) return { kind: "stack", route: "TeamDetail", params: { teamId } };
    return { kind: "tab", route: "الفرق" };
  }
  for (const entry of ENTRIES) {
    for (const alias of entry.aliases) {
      if (alias.toLowerCase().replace(/[\s_-]+/g, "") === key) return entry.target;
      if (alias.toLowerCase() === keyWithSpaces) return entry.target;
    }
  }
  return null;
}

/**
 * وجهة بديلة حسب نوع الإشعار: لما الإشعار ييجي من غير deeplink (أو بوجهة
 * مش معروفة) لازم يفتح حاجة مفيدة بدل ما الضغط يضيع. «الرئيسية» هي الحد
 * الأدنى، والأنواع اللي ليها شاشة واضحة بتفتحها.
 */
export function fallbackTargetForKind(kind: unknown): NotificationTarget {
  const key =
    typeof kind === "string"
      ? kind
          .trim()
          .toLowerCase()
          .replace(/[\s_-]+/g, "")
      : "";
  switch (key) {
    case "teammessages":
    case "teamrequests":
    case "team":
    case "teams":
      return { kind: "tab", route: "الفرق" };
    case "events":
    case "community":
      return { kind: "tab", route: "Community" };
    case "codes":
      return { kind: "stack", route: "RedeemCodes" };
    case "partners":
    case "store":
      return { kind: "stack", route: "Store" };
    case "tournaments":
      return { kind: "stack", route: "LiveTournament" };
    case "heroes":
      return { kind: "stack", route: "HeroesList" };
    case "items":
      return { kind: "stack", route: "ItemsList" };
    case "emblems":
      return { kind: "stack", route: "EmblemsList" };
    case "spells":
      return { kind: "stack", route: "SpellsList" };
    default:
      return { kind: "tab", route: "الرئيسية" };
  }
}
