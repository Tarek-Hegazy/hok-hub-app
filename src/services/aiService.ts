import { ZHIPU_API_KEY } from "@env";
import { Hero } from "../store/slices/heroesSlice";
import { getRoleLabels } from "../components/heroes/heroData";
import { Equipment } from "../store/slices/equipmentSlice";

const API_KEY = ZHIPU_API_KEY;
const API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions";

const buildPrompt = (
  hero: Hero,
  allEquipment: Equipment[],
  userPrompt: string
): string => {
  // --- 1. فلترة مسبقة لإزالة معدات التجول ---
  const filteredEquipment = allEquipment.filter(
    (eq) => eq.category?.[0]?.en !== "Roaming"
  );

  const skillsListString = hero.skills
    ?.map((skill) => `- ${skill.name?.ar}: ${skill.description?.ar}`)
    .join("\n");

  // هنبعت للـ AI القائمة المفلترة فقط
  const equipmentListString = filteredEquipment
    .map(
      (eq) =>
        `- ID: "${eq.id}", Name: "${eq.name?.ar}", Category: "${
          eq.category?.[0]?.ar
        }", Attributes: ${JSON.stringify(
          eq.attributes
        )}, Passives: ${JSON.stringify(eq.passives)}`
    )
    .join("\n");

  return `
    أنت خبير استراتيجي عالمي في لعبة MOBA. مهمتك هي إنشاء بناء معدات (build) احترافي ومثالي.

    ### بيانات التحليل:
    1.  **البطل:**
        - الاسم: ${hero.name?.ar}
        - الدور (الأدوار): ${getRoleLabels(hero.role).map((r) => r.ar || r.en).join(" / ")}
    2.  **طلب المستخدم (بالعربية، قم بترجمته وفهمه بدقة):** "${userPrompt}"
    3.  **قائمة المعدات المتاحة لك للاختيار منها (تمت فلترة معدات التجول مسبقًا):**
        ${equipmentListString}

    ---
    ### القواعد الإلزامية الصارمة (يجب اتباعها بترتيب وبدون أي استثناء):
    1.  **عدد المعدات:** يجب أن يتكون الرد من **6** معدات فريدة بالضبط.
    2.  **الحذاء أولاً:** العنصر الأول **دائمًا** يجب أن يكون ID لمعدة من صنف "الحركة".
    3.  **قاعدة نوع الضرر (الأهم):**
        - إذا كان دور البطل يحتوي على "ساحر"، **ممنوع منعًا باتًا** اختيار أي معدة تعطي "هجوم جسدي".
        - إذا كان دور البطل يحتوي على "مقاتل" أو "سفاح" أو "رامي"، **ممنوع منعًا باتًا** اختيار أي معدة تعطي "قوة سحرية".
    4.  **قاعدة منطق الأدوار (بعد تطبيق قاعدة نوع الضرر):**
        - إذا كان دور البطل "مدرع" (Tank) وطلب المستخدم "تحمل الضرر"، **يجب** أن يكون البناء يحتوي على 4 معدات دفاعية على الأقل.
        - إذا كان دور البطل "مدرع" ويلعب في "الأدغال" (Jungle)، **يجب** أن يحتوي البناء على معدة أو اثنتين للهجوم والباقي دفاع.
        - إذا كان دور البطل يحتوي على "دعم"، **يجب** إعطاء الأولوية القصوى لمعدات مساعدة الفريق (شفاء، دروع، تقليل فترة الاستعداد).
    5.  **التنسيق النهائي:** ردك **يجب** أن يكون مصفوفة JSON تحتوي على 6 IDs فريدة للمعدات فقط. لا تكتب أي كلمة أو شرح إضافي نهائيًا.
  `;
};

export const generateZhipuAIBuild = async (
  hero: Hero,
  allEquipment: Equipment[],
  userPrompt: string
): Promise<string[] | null> => {
  const prompt = buildPrompt(hero, allEquipment, userPrompt);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: "glm-4",
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
      }),
    });

    if (!response.ok) {
      console.error("Zhipu AI Error Response:", await response.text());
      return null;
    }

    const data = await response.json();
    const content = data.choices[0].message.content;

    console.log("RAW AI RESPONSE CONTENT:", content);

    const jsonMatch = content.match(/\[.*?\]/s);
    if (!jsonMatch || !jsonMatch[0]) {
      console.error("Could not find a JSON array in the AI response:", content);
      return null;
    }

    const jsonString = jsonMatch[0];
    const result = JSON.parse(jsonString);

    if (Array.isArray(result)) return result;
    const key = Object.keys(result)[0];
    return result[key];
  } catch (error) {
    console.error("Failed to generate build with Zhipu AI:", error);
    return null;
  }
};
