// src/lib/pushRegistration.ts

// تسجيل توكن الجهاز على الحساب + مزامنة تفضيلات الإشعارات مع السيرفر.
// كل النداءات هنا "أفضل جهد": لو الجداول لسه مش موجودة على قاعدة البيانات،
// التطبيق بيكمل عادي من غير أي كراش ومن غير ما يمنع تسجيل الدخول.
import { supabase } from "./supabaseClient";
import { NotificationPrefs } from "./notificationPrefs";

const KIND_TO_COLUMN: Record<keyof NotificationPrefs, string> = {
  teamMessages: "team_messages",
  teamRequests: "team_requests",
  events: "events",
  codes: "codes",
  dailyPoints: "daily_points",
  partners: "partners",
  tournaments: "tournaments",
  heroes: "heroes",
  items: "items",
  emblems: "emblems",
  spells: "spells",
};

export async function registerDeviceToken(
  userId: string,
  token: string,
  platform?: string,
): Promise<void> {
  if (!userId || !token) return;
  try {
    await supabase.from("device_tokens").upsert(
      {
        user_id: userId,
        token,
        platform: platform ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,token" },
    );
  } catch {
    // الجدول مش موجود أو الشبكة وقعت — التوكن لسه محفوظ على profiles.
  }
}

export async function syncNotificationPrefs(
  userId: string | null | undefined,
  prefs: NotificationPrefs,
): Promise<void> {
  if (!userId) return;
  const row: Record<string, unknown> = {
    user_id: userId,
    updated_at: new Date().toISOString(),
  };
  (Object.keys(KIND_TO_COLUMN) as Array<keyof NotificationPrefs>).forEach((key) => {
    row[KIND_TO_COLUMN[key]] = prefs[key];
  });
  try {
    await supabase.from("notification_prefs").upsert(row, { onConflict: "user_id" });
  } catch {
    // نفس الحكاية: التفضيلات محفوظة على الجهاز وبتتزامن أول ما الجدول يبقى متاح.
  }
}
