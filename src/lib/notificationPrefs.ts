// src/lib/notificationPrefs.ts

// تفضيلات الإشعارات بتتحفظ على الجهاز. الأنواع دي هي نفسها اللي بتيجي في
// data.type في الإشعار، فأي إشعار جاي بنوع مقفول بيتفلتر قبل ما يظهر.
import AsyncStorage from "@react-native-async-storage/async-storage";

export type NotificationKind = "teamMessages" | "teamRequests" | "events" | "codes" | "dailyPoints";

export interface NotificationKindMeta {
  key: NotificationKind;
  label: string;
  description: string;
}

export const NOTIFICATION_KINDS: NotificationKindMeta[] = [
  {
    key: "teamMessages",
    label: "رسايل الفريق",
    description: "لما حد يبعت رسالة في فريقك",
  },
  {
    key: "teamRequests",
    label: "طلبات الانضمام",
    description: "لما حد يطلب ينضم لفريقك",
  },
  {
    key: "events",
    label: "الأحداث والبوستات",
    description: "أحداث جديدة وبوستات في المجتمع",
  },
  {
    key: "codes",
    label: "الأكواد والتحديثات",
    description: "أكواد استرداد جديدة وتحديثات التطبيق",
  },
  {
    key: "dailyPoints",
    label: "تذكير النقاط اليومية",
    description: "تذكير إنك تجمع نقاطك اليومية",
  },
];

export type NotificationPrefs = Record<NotificationKind, boolean>;

// كل حاجة مفعّلة افتراضيًا.
export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  teamMessages: true,
  teamRequests: true,
  events: true,
  codes: true,
  dailyPoints: true,
};

const PREFS_KEY = "hokhub-notification-prefs";
const ASKED_KEY = "hokhub-notification-permission-asked";

const isKind = (value: string): value is NotificationKind =>
  NOTIFICATION_KINDS.some((item) => item.key === value);

export async function loadNotificationPrefs(): Promise<NotificationPrefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    const parsedRaw = JSON.parse(raw) as unknown;
    // ملف محفوظ تالف (null/مصفوفة/نص) ميكسرش التطبيق — بنتجاهله ونرجع الافتراضي.
    const parsed: Record<string, unknown> =
      parsedRaw && typeof parsedRaw === "object" && !Array.isArray(parsedRaw)
        ? (parsedRaw as Record<string, unknown>)
        : {};
    const result = { ...DEFAULT_NOTIFICATION_PREFS };
    Object.keys(parsed).forEach((key) => {
      if (isKind(key) && typeof parsed[key] === "boolean") {
        result[key] = parsed[key] as boolean;
      }
    });
    return result;
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // التفضيلات مش حرجة — لو الحفظ فشل بنكمّل بالحالة الحالية.
  }
}

// مفتاح النوع جاي من بيانات الإشعار. أي إشعار من غير نوع بنسيبه يعدي.
export function isNotificationKindEnabled(
  prefs: NotificationPrefs,
  data: Record<string, unknown> | undefined,
): boolean {
  const rawType = data?.type;
  if (typeof rawType !== "string" || !isKind(rawType)) return true;
  return prefs[rawType] !== false;
}

export async function hasAskedNotificationPermission(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ASKED_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markNotificationPermissionAsked(): Promise<void> {
  try {
    await AsyncStorage.setItem(ASKED_KEY, "1");
  } catch {
    // مش حرج.
  }
}
