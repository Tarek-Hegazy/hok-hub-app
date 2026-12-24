// src/lib/adminPanel.ts
//
// لوحة الإدارة: أي مفاتيح تتحكم في كروت اللوحة، واسم اللوحة حسب نوع الحساب.
// قاعدة طارق: اللوحة تظهر في البروفايل بس لو الحساب عنده صلاحية واحدة على
// الأقل بتفتح كارت/شاشة فعلية. صفر صلاحيات = التاب تختفي خالص.

import { getAccountTypeLabelFromStyles } from "../services/accountTypeStyles";

/** كل المفاتيح اللي ليها كارت في لوحة الإدارة. */
export const ADMIN_CARD_KEYS = [
  "stats.view",
  "sections.view",
  "messages.manage",
  "notifications.send",
  "reports.manage",
  "customization.edit",
  "posts.moderate",
  "ui.edit_heroes",
  "ui.edit_carousel",
  "ui.edit_free_screen",
  "ui.edit_tierlist",
  "spells.edit",
  "permissions.manage",
  "ui.edit_sections",
  "ui.edit_strings",
  "users.manage",
  "shop.accounts.review",
] as const;

/** اسم اللوحة حسب نوع الحساب — مش «لوحة الأدمن» للكل. */
export function adminPanelLabel(accountType: string | null | undefined): string {
  const key = String(accountType ?? "")
    .trim()
    .toUpperCase();
  if (key && key !== "ADMIN") {
    // النوع الجديد اللي بيتضاف من الشاشة اسمه جاي من الداتابيز.
    const fromDb = getAccountTypeLabelFromStyles(key);
    if (fromDb) return `لوحة ${fromDb}`;
  }
  switch (key) {
    case "ADMIN":
      return "لوحة الأدمن";
    case "MODERATOR":
      return "لوحة المشرف";
    case "CONTENT_CREATOR":
      return "لوحة صانع المحتوى";
    case "STREAMER":
      return "لوحة الستريمر";
    case "SHOP_OWNER":
      return "لوحة صاحب المتجر";
    default:
      return "لوحة الإدارة";
  }
}

/** هل الحساب عنده صلاحية واحدة على الأقل بتفتح كارت؟ */
export function hasAnyAdminCard(permissionMap: Record<string, boolean | undefined>): boolean {
  return ADMIN_CARD_KEYS.some((key) => permissionMap[key] === true);
}
