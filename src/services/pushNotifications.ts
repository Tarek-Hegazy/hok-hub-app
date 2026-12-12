import { supabase } from "../lib/supabaseClient";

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
  addNotificationResponseReceivedListener: (callback: (response: NotificationResponseLike) => void) => { remove: () => void };
  getLastNotificationResponseAsync?: () => Promise<NotificationResponseLike | null>;
}

function getEasProjectId(): string | undefined {
  try {
    const constants = eval("require('expo-constants')") as { easConfig?: { projectId?: string }; expoConfig?: { extra?: { eas?: { projectId?: string } } } };
    return constants.easConfig?.projectId ?? constants.expoConfig?.extra?.eas?.projectId;
  } catch {
    return undefined;
  }
}

function loadOptionalNotifications(): NotificationsModuleLike | null {
  try {
    // Keep the package name out of the static dependency graph until expo-notifications is installed.
    return eval("require('expo-notifications')") as NotificationsModuleLike;
  } catch {
    return null;
  }
}

function readCommunityTap(response: NotificationResponseLike | null | undefined): CommunityNotificationTap | null {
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

  try {
    const currentPermission = await notifications.getPermissionsAsync();
    const permission = currentPermission.status === "granted"
      ? currentPermission
      : await notifications.requestPermissionsAsync();
    if (permission.status === "granted") {
      const projectId = getEasProjectId();
      const result = await notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
      if (result.data) {
        const { error } = await supabase.from("profiles")
          .update({ expo_push_token: result.data }).eq("id", userId);
        if (error) console.warn("Could not register Expo push token:", error.message);
      }
    }

  } catch (error) {
    // Push notifications are optional until expo-notifications is installed and configured.
    console.info("Push notification setup is unavailable:", error instanceof Error ? error.message : error);
  }

  try {
    const lastResponse = await notifications.getLastNotificationResponseAsync?.();
    const tap = readCommunityTap(lastResponse);
    if (tap) onCommunityTap(tap);
  } catch (error) {
    console.info("Could not read the last notification response:", error instanceof Error ? error.message : error);
  }

  return () => subscription.remove();
}
