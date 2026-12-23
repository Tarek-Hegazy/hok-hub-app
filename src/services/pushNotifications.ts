import { supabase } from "../lib/supabaseClient";
import {
  hasAskedNotificationPermission,
  isNotificationKindEnabled,
  loadNotificationPrefs,
  markNotificationPermissionAsked,
  syncNotificationPrefsToServer,
} from "../lib/notificationPrefs";
import { registerDeviceToken } from "../lib/pushRegistration";
import Constants from "expo-constants";
import { notificationsModule } from "../lib/notificationsModule";
import {
  NotificationTarget,
  fallbackTargetForKind,
  resolveNotificationTarget,
} from "../lib/notificationRoutes";
import { isTapAlreadyHandled } from "../lib/pendingNotificationTap";

export interface NotificationTap {
  /** الوجهة اللي هنفتحها، أو null لو الإشعار مالوش وجهة معروفة. */
  target: NotificationTarget | null;
  params?: Record<string, unknown>;
  /** القيمة الخام اللي جت في الإشعار — بتتسجل في اللوج لو الوجهة مش معروفة. */
  raw?: string;
}

interface NotificationResponseLike {
  notification?: {
    request?: { identifier?: string; content?: { data?: Record<string, unknown> } };
  };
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

/**
 * بيقرا وجهة الإشعار من الحقول اللي بتوصل فعلًا. دالة الإرسال
 * (`supabase/functions/send-push`) بتبعت `deeplink`، وفيه إشعارات قديمة/يدوية
 * بتبعت `screen` أو `route` — والقيمة بتتحوّل لشاشة معروفة في
 * `notificationRoutes`. قبل كده الشرط كان `data.screen === "Community"` بس،
 * وأي إشعار تاني كان بيضغط عليه المستخدم ومفيش حاجة بتحصل.
 */
export function readNotificationTap(
  response: NotificationResponseLike | null | undefined,
): NotificationTap | null {
  const data = response?.notification?.request?.content?.data;
  if (!data) return null;
  const rawCandidate = data.deeplink ?? data.route ?? data.target ?? data.screen;
  const raw = typeof rawCandidate === "string" ? rawCandidate : undefined;
  const resolved = resolveNotificationTarget(rawCandidate);
  // مفيش وجهة أو وجهة مش معروفة: منسيبش الضغط يضيع — بنفتح وجهة النوع،
  // والحد الأدنى الرئيسية.
  const target = resolved ?? fallbackTargetForKind(data.type);
  if (!resolved && raw) console.info("[push] unknown notification target:", raw);
  // الوجهة ممكن تكون جاية بمعرّف (بطل/معدة) من بيكر الوجهة في لوحة الأدمن.
  const params: Record<string, unknown> = { ...(target.params ?? {}) };
  if (typeof data.eventId === "string") params.eventId = data.eventId;
  return { target, params: Object.keys(params).length ? params : undefined, raw };
}

export async function initializePushNotifications(
  userId: string,
  onNotificationTap: (tap: NotificationTap) => void,
): Promise<() => void> {
  const notifications = loadOptionalNotifications();
  if (!notifications) return () => undefined;

  // الفلترة بتحصل على السيرفر قبل الإرسال، فلازم تفضيلات المستخدم تكون
  // موجودة في الداتابيز مش على الجهاز بس.
  void loadNotificationPrefs().then((prefs) => syncNotificationPrefsToServer(prefs));

  const subscription = notifications.addNotificationResponseReceivedListener((response) => {
    // نفس الضغطة اللي فتحت التطبيق بتوصل هنا كمان على أندرويد — بنتجاهلها لو
    // اتعالجت خلاص عشان مايحصلش تنقل مرتين.
    const identifier = response?.notification?.request?.identifier;
    void isTapAlreadyHandled(identifier).then((handled) => {
      if (handled) return;
      const tap = readNotificationTap(response);
      if (tap) onNotificationTap(tap);
    });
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

  // الإشعار اللي فتح التطبيق بيتقرا بدري في lib/pendingNotificationTap (قبل
  // أي رسم)، فمش بنقراه هنا تاني عشان مايحصلش تنقل مكرر.

  return () => subscription.remove();
}
