import { Hero } from "../store/slices/heroesSlice";
import { Equipment } from "../store/slices/equipmentSlice";
import { Emblem } from "../store/slices/emblemsSlice";
import { getRoleLabels } from "../components/heroes/heroData";

// --- أنواع البيانات المستخدمة ---
type LocalizedText = { [languageCode: string]: string };

export type BuildGoal =
  | "ANTI_HEAL"
  | "BURST_DAMAGE"
  | "SUSTAINED_DAMAGE"
  | "ANTI_TANK"
  | "TANKY";

interface HeroProfile {
  primaryDamageType: "Physical" | "Magic" | "Hybrid" | "Unknown";
  roles: string[];
}

// --- الدوال المساعدة ---

const normalizeArabic = (text: string): string => {
  if (!text) return "";
  return text.replace(/[أإآ]/g, "ا").replace(/[\u064B-\u0652]/g, "");
};

const buildHeroProfile = (hero: Hero, allEmblems: Emblem[]): HeroProfile => {
  const roles = getRoleLabels(hero.role).map((role) => role.en || role.ar || "");
  let physicalScore = 0;
  let magicScore = 0;

  const recommendedEmblemId = hero.recommendedEmblems?.[0]?.emblemId;
  if (recommendedEmblemId) {
    const emblem = allEmblems.find((e) => e.id === recommendedEmblemId);
    emblem?.attributes?.forEach((attr) => {
      if (attr.name.toLowerCase().includes("physical attack")) physicalScore++;
      if (attr.name.toLowerCase().includes("magic power")) magicScore++;
    });
  }

  if (roles.includes("Mage")) magicScore += 2;
  if (roles.some((r) => ["Fighter", "Marksman", "Assassin"].includes(r)))
    physicalScore += 2;

  let primaryDamageType: HeroProfile["primaryDamageType"] = "Unknown";
  if (magicScore > 0 && physicalScore > 0) {
    primaryDamageType = "Hybrid";
  } else if (magicScore > physicalScore) {
    primaryDamageType = "Magic";
  } else if (physicalScore > magicScore) {
    primaryDamageType = "Physical";
  }

  return { primaryDamageType, roles };
};

const KEYWORDS_MAP: { [key in BuildGoal]: string[] } = {
  ANTI_HEAL: ["شفاء", "هيل", "استعادة", "استرجاع", "life steal", "spell vamp"],
  BURST_DAMAGE: ["انفجاري", "burst", "لحظي", "دمج عالي"],
  SUSTAINED_DAMAGE: ["مستمر", "dps", "مطول"],
  ANTI_TANK: ["درع", "دروع", "تانك", "مدرع", "tank", "دفاع"],
  TANKY: ["تحمل", "دفاعي", "تانكي", "tanky"],
};

const parseUserPrompt = (prompt: string): BuildGoal[] => {
  const normalizedPrompt = normalizeArabic(prompt.toLowerCase());
  const goals: BuildGoal[] = [];
  for (const goal in KEYWORDS_MAP) {
    if (
      KEYWORDS_MAP[goal as BuildGoal].some((keyword) =>
        normalizedPrompt.includes(keyword)
      )
    ) {
      goals.push(goal as BuildGoal);
    }
  }
  return goals;
};

// --- الدالة الرئيسية لتوليد البيلد ---
export const generateBuild = (
  hero: Hero,
  userPrompt: string,
  allEquipment: Equipment[],
  allEmblems: Emblem[],
  allHeroes: Hero[],
  enemyHeroNames: string[] = []
): string[] => {
  const profile = buildHeroProfile(hero, allEmblems);
  const goals = parseUserPrompt(userPrompt);

  let build: string[] = [];
  let availableItems = [...allEquipment];

  // --- 1. فلترة صارمة: إزالة المعدات الخاصة والغير مناسبة ---
  availableItems = availableItems.filter((item) => {
    const category = item.category?.[0]?.en;
    if (category === "Roaming" || category === "Jungle") {
      return false; // استبعاد معدات التجول والأدغال نهائيًا
    }

    const attrs = item.attributes || [];
    if (profile.primaryDamageType === "Magic") {
      return !attrs.some((a) => a.name?.en === "Physical Attack");
    }
    if (profile.primaryDamageType === "Physical") {
      return !attrs.some((a) => a.name?.en === "Magic Power");
    }
    return true; // للأبطال الهجين
  });

  const addItemToBuild = (itemId: string) => {
    if (itemId && !build.includes(itemId) && build.length < 6) {
      build.push(itemId);
      availableItems = availableItems.filter((i) => i.id !== itemId);
    }
  };

  // --- 2. خطة بناء منظمة ---

  // الخطوة (أ): تحديد عدد خانات الدفاع والهجوم الإلزامية
  let requiredDefenseSlots = 0;
  if (profile.roles.includes("Tank")) requiredDefenseSlots = 3;
  else if (profile.roles.includes("Fighter")) requiredDefenseSlots = 2;
  else if (profile.roles.includes("Support")) requiredDefenseSlots = 2;

  if (goals.includes("TANKY")) {
    requiredDefenseSlots = Math.max(requiredDefenseSlots, 3);
  }

  // الخطوة (ب): الحذاء أولاً (إلزامي)
  const bootsPool = availableItems.filter(
    (i) => i.category?.[0]?.en === "Movement"
  );
  let chosenBoot = bootsPool[0]; // حذاء افتراضي
  if (chosenBoot) addItemToBuild(chosenBoot.id);

  // إزالة كل الأحذية الأخرى من القائمة المتاحة
  availableItems = availableItems.filter(
    (i) => i.category?.[0]?.en !== "Movement"
  );

  // الخطوة (ج): المعدات الأساسية للهدف
  if (goals.includes("ANTI_HEAL")) {
    const antiHealId =
      profile.primaryDamageType === "Magic" ? "glowing_wand" : "sea_halberd";
    addItemToBuild(antiHealId);
  }

  // الخطوة (د): ملء خانات الدفاع الإلزامية
  const defenseItems = availableItems
    .filter((i) => i.category?.[0]?.en === "Defense")
    .slice(0, requiredDefenseSlots);
  defenseItems.forEach((item) => addItemToBuild(item.id));

  // الخطوة (هـ): ملء باقي الخانات بمعدات الضرر
  const damageItems = availableItems.filter(
    (i) =>
      i.category?.[0]?.en === "Physical Attack" ||
      i.category?.[0]?.en === "Magic Attack"
  );
  damageItems.forEach((item) => {
    if (build.length < 6) {
      addItemToBuild(item.id);
    }
  });

  // الخطوة (و): لو لسه ناقص، نضيف أي معدات دفاعية متبقية
  if (build.length < 6) {
    const remainingDefense = availableItems.filter(
      (i) => i.category?.[0]?.en === "Defense"
    );
    remainingDefense.forEach((item) => {
      if (build.length < 6) {
        addItemToBuild(item.id);
      }
    });
  }

  return build.slice(0, 6);
};
