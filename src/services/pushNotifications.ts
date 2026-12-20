import { supabase } from "../lib/supabaseClient";
import {
  hasAskedNotificationPermission,
  isNotificationKindEnabled,
  loadNotificationPrefs,
  markNotificationPermissionAsked,
} from "../lib/notificationPrefs";
import { registerDeviceToken } from "../lib/pushRegistration";
import Constants from "expo-constants";
import { notificationsModule } from "../lib/notificationsModule";

export interface CommunityNotificationTap {
  screen: "Community";
  eventId?: string;
}

interface NotificationResponseLike {
  notification?: { request?: { content?: { data?: Record<string, unknown> } } };
}

interface NotificationsModuleLike {
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
  getExpoPushTokenAsync: (options?: { projectId?: string }) => Promise<{ data: string }>;
  addNotificationResponseReceivedListener: (
    callback: (response: NotificationResponseLike) => void,
  ) => { remove: () => void };
  getLastNotificationResponseAsync?: () => Promise<NotificationResponseLike | null>;
  setNotificationHandler?: (handler: {
    handleNotification: (notification: NotificationResponseLike) => Promise<{
      shouldShowBanner: boolean;
      shouldShowList: boolean;
      shouldPlaySound: boolean;
      shouldSetBadge: boolean;
    }>;
  }) => void;
}

function getEasProjectId(): string | undefined {
  try {
    // استيراد ثابت: نفس سبب notificationsModule — الـeval بيخرج من رسم
    // الاعتماديات، فكان بيرمي ويرجّع undefined والتوكن ماكانش بيتسجل.
    const constants = Constants as unknown as {
      easConfig?: { projectId?: string };
      expoConfig?: { extra?: { eas?: { projectId?: string } } };
    };
    return constants.easConfig?.projectId ?? constants.expoConfig?.extra?.eas?.projectId;
  } catch {
    return undefined;
  }
}

function loadOptionalNotifications(): NotificationsModuleLike | null {
  try {
    // استيراد ثابت من notificationsModule (على الويب بيرجّع null).
    return notificationsModule as unknown as NotificationsModuleLike | null;
  } catch {
    return null;
  }
}

function readCommunityTap(
  response: NotificationResponseLike | null | undefined,
): CommunityNotificationTap | null {
  const data = response?.notification?.request?.content?.data;
  if (!data || data.screen !== "Community") return null;
  return {
    screen: "Community",
    eventId: typeof data.eventId === "string" ? data.eventId : undefined,
  };
}

export async function initializePushNotifications(
  userId: string,
  onCommunityTap: (tap: CommunityNotificationTap) => void,
): Promise<() => void> {
  const notifications = loadOptionalNotifications();
  if (!notifications) return () => undefined;

  const subscription = notifications.addNotificationResponseReceivedListener((response) => {
    const tap = readCommunityTap(response);
    if (tap) onCommunityTap(tap);
  });

  // إشعار بيوصل والتطبيق مفتوح: بنعرضه بس لو نوعه مفعّل في التفضيلات.
  try {
    notifications.setNotificationHandler?.({
      handleNotification: async (notification) => {
        const prefs = await loadNotificationPrefs();
        const enabled = isNotificationKindEnabled(
          prefs,
          notification?.notification?.request?.content?.data,
        );
        return {
          shouldShowBanner: enabled,
          shouldShowList: enabled,
          shouldPlaySound: enabled,
          shouldSetBadge: false,
        };
      },
    });
  } catch {
    // لو الحزمة مش داعمة الـhandler بنكمّل عادي.
  }

  try {
    const currentPermission = await notifications.getPermissionsAsync();
    const alreadyGranted = currentPermission.status === "granted";
    // بنسأل مرة واحدة بس بعد أول دخول، وبنفتكر إننا سألنا.
    const asked = await hasAskedNotificationPermission();
    const permission =
      alreadyGranted || asked ? currentPermission : await notifications.requestPermissionsAsync();
    if (!asked) await markNotificationPermissionAsked();
    if (permission.status === "granted") {
      const projectId = getEasProjectId();
      const result = await notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined,
      );
      if (result.data) {
        await supabase.from("profiles").update({ expo_push_token: result.data }).eq("id", userId);
        await registerDeviceToken(userId, result.data, "android");
      }
    }
  } catch {
    // Push notifications are optional until expo-notifications is installed and configured.
    // Push notification setup is optional and can be retried on the next launch.
  }

  try {
    const lastResponse = await notifications.getLastNotificationResponseAsync?.();
    const tap = readCommunityTap(lastResponse);
    if (tap) onCommunityTap(tap);
  } catch (error) {
    console.info(
      "Could not read the last notification response:",
      error instanceof Error ? error.message : error,
    );
  }

  return () => subscription.remove();
}
