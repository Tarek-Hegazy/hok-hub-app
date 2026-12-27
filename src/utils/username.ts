// 16 حرفًا: طارق طلب الزيادة من 14 لـ16 (27 ديسمبر 2026، فويس 272374871)،
// والحد ده لازم يطابق شرط الدالتين set_initial_username وchange_username في
// supabase/migrations/20261273_username_max_16.sql — لو اختلفوا الشاشة بتسمح
// باسم والسيرفر بيرفضه.
export const USERNAME_MAX_LENGTH = 16;

// المسموح: حروف إنجليزي وعربي (بما فيها أ إ آ ة ى ئ ؤ والپارسي), أرقام, شرطة سفلية, ومسافة.
const USERNAME_ALLOWED_CHARS =
  "a-zA-Z0-9_ \u0621-\u064A\u0660-\u0669\u067E\u0686\u0698\u06A9\u06AF\u06CC";

export const USERNAME_ALLOWED_PATTERN = new RegExp(`^[${USERNAME_ALLOWED_CHARS}]*$`);

const USERNAME_STRIP_PATTERN = new RegExp(`[^${USERNAME_ALLOWED_CHARS}]`, "g");

export function sanitizeUsernameInput(value: string): string {
  return value.replace(USERNAME_STRIP_PATTERN, "");
}
