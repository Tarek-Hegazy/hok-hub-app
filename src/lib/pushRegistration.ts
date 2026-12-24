// src/lib/pushRegistration.ts

// تسجيل توكن الجهاز على الحساب + مزامنة تفضيلات الإشعارات مع السيرفر.
// كل النداءات هنا "أفضل جهد": لو الجداول لسه مش موجودة على قاعدة البيانات،
// التطبيق بيكمل عادي من غير أي كراش ومن غير ما يمنع تسجيل الدخول.
//
// قاعدة الخصوصية (24 ديسمبر): التوكن بتاع الجهاز بيتقفل على الحساب اللي داخل
// عليه دلوقتي. الخروج بيفكّ التوكن من الحساب فورًا، والدخول بيربطه بالحساب
// الجديد — عشان جهاز متسجّل بحساب تاني مايستقبلش رسايل الحساب اللي قبله.
import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "./supabaseClient";
import { NotificationPrefs } from "./notificationPrefs";

const TOKEN_STORAGE_KEY = "push:device-token";

const KIND_TO_COLUMN: Record<keyof NotificationPrefs, string> = {
  teamMessages: "team_messages",
  teamRequests: "team_requests",
  events: "events",
  codes: "codes",
  partners: "partners",
  tournaments: "tournaments",
  heroes: "heroes",
  items: "items",
  emblems: "emblems",
  spells: "spells",
};

/** آخر توكن اتسجّل على الجهاز — بنستخدمه وقت الخروج من غير ما نسأل Expo تاني. */
export async function readDeviceToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

async function saveDeviceToken(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // مفيش تخزين — بنكمل، والخروج هيدور على التوكن من Expo.
  }
}

export async function registerDeviceToken(
  userId: string,
  token: string,
  platform?: string,
): Promise<void> {
  if (!userId || !token) return;
  await saveDeviceToken(token);
  try {
    // لو دالة claim_device_token موجودة على السيرفر، هي اللي بتاخد التوكن من أي
    // حساب تاني على نفس الجهاز وتربطه بالحساب الحالي في خطوة واحدة.
    const { error } = await supabase.rpc("claim_device_token", {
      p_token: token,
      p_platform: platform ?? null,
    });
    if (!error) return;
  } catch {
    // الدالة لسه مش متطبّقة على الداتابيز — بنكمّل بالمسار العادي تحت.
  }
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

/**
 * فكّ التوكن عن الحساب: بيمسح صف الجهاز ده بس (مش أجهزة الحساب التانية)،
 * وبيفضّي التوكن من البروفايل لو هو نفسه.
 */
export async function releaseDeviceToken(userId: string, token: string): Promise<void> {
  if (!userId || !token) return;
  try {
    const { error } = await supabase.rpc("release_device_token", { p_token: token });
    if (!error) {
      await AsyncStorage.removeItem(TOKEN_STORAGE_KEY).catch(() => undefined);
      return;
    }
  } catch {
    // الدالة لسه مش متطبّقة — بنكمّل بالحذف المباشر تحت.
  }
  try {
    await supabase.from("device_tokens").delete().eq("user_id", userId).eq("token", token);
    await supabase
      .from("profiles")
      .update({ expo_push_token: null })
      .eq("id", userId)
      .eq("expo_push_token", token);
    await AsyncStorage.removeItem(TOKEN_STORAGE_KEY).catch(() => undefined);
  } catch {
    // أفضل جهد: لو فشل، التوكن بيفضل على الحساب لحد أول دخول تاني على الجهاز.
  }
}

/**
 * بينده وقت الخروج: بيجيب توكن الجهاز (من التخزين، وإلا من Expo) وبيفكّه عن
 * الحساب اللي خارج دلوقتي. لازم يتنده قبل signOut عشان الجلسة تبقى موجودة.
 */
export async function unbindDeviceTokenForCurrentUser(): Promise<void> {
  let userId: string | null = null;
  try {
    const { data } = await supabase.auth.getSession();
    userId = data.session?.user.id ?? null;
  } catch {
    return;
  }
  if (!userId) return;

  let token = await readDeviceToken();
  if (!token) {
    try {
      const { notificationsModule } = await import("./notificationsModule");
      const Constants = (await import("expo-constants")).default;
      const projectId =
        (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
          ?.projectId ?? undefined;
      const result = await notificationsModule?.getExpoPushTokenAsync?.(
        projectId ? { projectId } : undefined,
      );
      token = result?.data ?? null;
    } catch {
      token = null;
    }
  }
  if (!token) return;
  await releaseDeviceToken(userId, token);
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
