// src/lib/attributeNames.ts
//
// أسماء السمات كما تظهر للمستخدم.
//
// ليه ملف منفصل: الأسماء بتيجي من الداتابيز (equipment.attributes[].name.ar)،
// وبعضها بصياغة قديمة اتغيّرت بقرار من طارق (٢٢ ديسمبر: «التبريد» بقت
// «تقليل وقت التهدئة»). الداتابيز بتفضل زي ما هي — الترجمة بتحصل وقت العرض،
// فأي شاشة بتعرض سمة (المقارنة، تفاصيل المعدة) بتاخد الاسم من هنا.
//
// أي صياغة جديدة تتضاف في MAP بس، ومفيش داعي نلمس الشاشات.

const MAP: Record<string, string> = {
  "تقليل التبريد": "تقليل وقت التهدئة",
  التبريد: "تقليل وقت التهدئة",

  // اختصارات سمات بتيجي من مصدر اللعبة (HOKMeta) في صفوف المعدات الجديدة
  // اللي سحب `sync/sync_game_data.py` بيضيفها: المصدر إنجليزي، والشاشة عربية.
  // المصطلحات هنا هي نفس اللي طارق استخدمها في المعدات الموجودة أصلًا.
  PDEF: "دفاع جسدي",
  MDEF: "دفاع سحري",
  PATK: "هجوم جسدي",
  MATK: "هجوم سحري",
  HP: "الصحة",
  MP: "المانا",
  CDR: "تقليل وقت التهدئة",
  ASPD: "سرعة الهجوم",
  MSPD: "سرعة الحركة",
  "Attack Speed": "سرعة الهجوم",
  "Movement Speed": "سرعة الحركة",
  "Physical Attack": "هجوم جسدي",
  "Magical Attack": "هجوم سحري",
  "Physical Defense": "دفاع جسدي",
  "Magical Defense": "دفاع سحري",
  "Crit Rate": "معدل الضربة الحرجة",
  "Crit Damage": "ضرر الضربة الحرجة",
  Lifesteal: "سرقة الحياة",
  "Physical Lifesteal": "سرقة الحياة الجسدية",
  "Magical Lifesteal": "سرقة الحياة السحرية",
  Resistance: "مقاومة",
  "Max HP": "الصحة القصوى",
  "Max Health": "الصحة القصوى",
  "Max Mana": "المانا القصوى",
  "Health Regen": "استعادة الصحة",
  "Cooldown Reduction": "تقليل وقت التهدئة",
  "Critical Rate": "معدل الضربة الحرجة",
  "Physical Lifesteal": "سرقة الحياة الجسدية",
  "Magical Lifesteal": "سرقة الحياة السحرية",
  "Max Mana": "المانا القصوى",
  "Mana Regeneration": "استعادة المانا",
};

/** الاسم المعروض لسمة: النسخة المصحّحة لو موجودة، وإلا الاسم زي ما هو. */
export function displayAttributeName(name: string): string {
  const clean = (name || "").trim();
  return MAP[clean] ?? clean;
}
