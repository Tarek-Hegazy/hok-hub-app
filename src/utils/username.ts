export const USERNAME_MAX_LENGTH = 14;

// المسموح: حروف إنجليزي وعربي (بما فيها أ إ آ ة ى ئ ؤ والپارسي), أرقام, شرطة سفلية, ومسافة.
const USERNAME_ALLOWED_CHARS =
  "a-zA-Z0-9_ \u0621-\u064A\u0660-\u0669\u067E\u0686\u0698\u06A9\u06AF\u06CC";

export const USERNAME_ALLOWED_PATTERN = new RegExp(
  `^[${USERNAME_ALLOWED_CHARS}]*$`,
);

const USERNAME_STRIP_PATTERN = new RegExp(`[^${USERNAME_ALLOWED_CHARS}]`, "g");

export function sanitizeUsernameInput(value: string): string {
  return value.replace(USERNAME_STRIP_PATTERN, "");
}
