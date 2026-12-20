// src/assets/data/index.ts
//
// سنابشوت ثابت من الداتا اللي كانت بتيجي من Supabase بس، ومدمج في الباكدج.
// الفكرة: أول فتحة للتطبيق — حتى من غير نت خالص — تلاقي الشاشات مليانة.
// السيرفر بيفضل هو المصدر: أول ما يرد، الداتا الجديدة بتحل محل السنابشوت
// (كل الـslices بتعمل replace/merge في fulfilled)، والسنابشوت بيفضل fallback.
//
// تحديث السنابشوت: أعد توليد الملفات من نفس الاستعلامات (شوف README هنا).

import emblemsJson from "./emblems.json";
import equipmentJson from "./equipment.json";
import heroesJson from "./heroes.json";
import homeSectionsJson from "./homeSections.json";
import spellsJson from "./spells.json";
import talentsJson from "./talents.json";

/** قايمة الأبطال الخفيفة (بدون تفاصيل/مهارات/أزياء). */
export const bundledHeroes = heroesJson;
/** المعدات كاملة بخصائصها — نفس شكل صفوف جدول equipment. */
export const bundledEquipment = equipmentJson;
export const bundledSpells = spellsJson;
export const bundledTalents = talentsJson;
export const bundledEmblems = emblemsJson;
export const bundledHomeSections = homeSectionsJson;
