export const USERNAME_MAX_LENGTH = 16;
export const USERNAME_ALLOWED_PATTERN = /^[a-zA-Z0-9_ ]*$/;

export function sanitizeUsernameInput(value: string): string {
  return value.replace(/[^a-zA-Z0-9_ ]/g, "");
}
