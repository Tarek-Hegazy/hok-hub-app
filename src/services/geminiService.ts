import { GEMINI_API_KEY } from "@env";
import { Hero } from "../store/slices/heroesSlice";
import { Equipment } from "../store/slices/equipmentSlice";
import { getRoleLabels } from "../components/heroes/heroData";

console.log("--- Checking GEMINI_API_KEY ---");
console.log("GEMINI API KEY LOADED:", GEMINI_API_KEY);
console.log("-----------------------------");

const API_KEY = GEMINI_API_KEY;
// const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${API_KEY}`;
const API_URL = `https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent?key=${API_KEY}`;

// --- تم تحديث هذه الدالة لتكون آمنة ومتوافقة مع الأنواع الجديدة ---
const buildPrompt = (
  hero: Hero,
  allEquipment: Equipment[],
  userPrompt: string
): string => {
  // 2. تحويل قائمة المهارات إلى نص منظم (مع حماية ضد null)
  const skillsListString = hero.skills
    ?.map(
      (skill) =>
        `- اسم المهارة: "${skill.name?.ar}", الوصف: "${skill.description?.ar}"`
    )
    .join("\n");

  // 3. تحويل قائمة المعدات إلى نص منظم (مع حماية ضد null واستخدام story)
  const equipmentListString = allEquipment
    .map(
      (eq) =>
        `- ID: "${eq.id}", Name: "${eq.name?.ar}", Description: "${eq.story?.ar}"`
    )
    .join("\n");

  // بناء الـ Prompt الكامل مع القاعدة الجديدة
  return `
    أنت خبير في لعبة MOBA. مهمتك هي اقتراح بناء معدات (build) لبطل معين بناءً على طلب المستخدم.

    معلومات البطل:
    - الاسم: ${hero.name?.ar}
    - الدور: ${getRoleLabels(hero.role).map((role) => role.ar || role.en).join(" / ")}
    - الوصف: ${typeof hero.description === "string" ? hero.description : hero.description?.ar}

    ---
    مهارات البطل (Active & Passive):
    ${skillsListString}
    ---

    قائمة كل المعدات المتاحة في اللعبة:
    ${equipmentListString}

    طلب المستخدم هو: "${userPrompt}"

    التعليمات:
    1. بناءً على طلب المستخدم ومعلومات البطل ومهاراته والمعدات المتاحة، اختر أفضل 6 معدات.
    2. يجب أن تكون كل المعدات الستة المختارة فريدة من نوعها ولا يوجد أي تكرار.
    3. يجب أن يكون ردك عبارة عن مصفوفة JSON تحتوي على IDs المعدات الستة فقط لا غير.
    4. لا تقم بإضافة أي نصوص أو شروحات إضافية خارج مصفوفة الـ JSON.

    مثال للرد الصحيح: ["item1", "item5", "item2", "item6", "item4", "item3"]
  `;
};

// --- تم تحديث أنواع المتغيرات في هذه الدالة ---
export const generateBuildFromPrompt = async (
  hero: Hero,
  allEquipment: Equipment[],
  userPrompt: string
): Promise<string[] | null> => {
  const prompt = buildPrompt(hero, allEquipment, userPrompt);

  console.log("URL BEING USED FOR FETCH:", API_URL);
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        // ... (safetySettings زي ما هي)
      }),
    });

    if (!response.ok) {
      console.error("API Error Response:", await response.text());
      return null;
    }

    const data = await response.json();

    if (!data.candidates || data.candidates.length === 0) {
      console.error("API Error: No candidates returned from Gemini.");
      return null;
    }

    const textResponse = data.candidates[0].content.parts[0].text;

    const cleanedText = textResponse.replace(/```json|```/g, "").trim();
    const result = JSON.parse(cleanedText);
    return result;
  } catch (error) {
    console.error("Failed to generate build:", error);
    return null;
  }
};
