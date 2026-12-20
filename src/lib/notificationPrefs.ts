// src/lib/notificationPrefs.ts

// تفضيلات الإشعارات بتتحفظ على الجهاز. الأنواع دي هي نفسها اللي بتيجي في
// data.type في الإشعار، فأي إشعار جاي بنوع مقفول بيتفلتر قبل ما يظهر.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabaseClient";

export type NotificationKind =
  | "teamMessages"
  | "teamRequests"
  | "events"
  | "codes"
  | "dailyPoints"
  | "partners"
  | "tournaments"
  | "heroes"
  | "items"
  | "emblems"
  | "spells";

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
  // الأنواع دي بتتحدد من مصدر الإشعار نفسه على السيرفر: عرض حساب جديد من
  // صفحة الشركاء، بطولة أو بث مباشر، أو إشعار الأدمن عن بطل/معدة/أركانا/تعويذة.
  {
    key: "partners",
    label: "الشركاء والعروض",
    description: "عروض شركاء وعروض حسابات جديدة",
  },
  {
    key: "tournaments",
    label: "البطولات والبث المباشر",
    description: "لما تبدأ بطولة أو بث مباشر",
  },
  {
    key: "heroes",
    label: "الأبطال",
    description: "إشعارات عن أبطال معيّنين",
  },
  {
    key: "items",
    label: "المعدات",
    description: "إشعارات عن معدات معيّنة",
  },
  {
    key: "emblems",
    label: "الأركانا",
    description: "إشعارات عن أركانا معيّنة",
  },
  {
    key: "spells",
    label: "التعويذات",
    description: "إشعارات عن تعويذات معيّنة",
  },
];

/** مجموعات مفاتيح الإشعارات — مفتاح رئيسي لكل مجموعة. */
export interface NotificationKindGroup {
  key: string;
  label: string;
  description: string;
  kinds: NotificationKind[];
}

export const NOTIFICATION_GROUPS: NotificationKindGroup[] = [
  {
    key: "game",
    label: "اللعبة",
    description: "أبطال ومعدات وأركانا وتعويذات وأكواد ونقاط",
    kinds: ["heroes", "items", "emblems", "spells", "codes", "dailyPoints"],
  },
  {
    key: "community",
    label: "المجتمع",
    description: "أحداث وبوستات وبطولات وبث مباشر",
    kinds: ["events", "tournaments"],
  },
  {
    key: "team",
    label: "الفريق",
    description: "رسايل فريقك وطلبات الانضمام",
    kinds: ["teamMessages", "teamRequests"],
  },
  {
    key: "store",
    label: "المتجر",
    description: "عروض الشركاء وعروض الحسابات",
    kinds: ["partners"],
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
  partners: true,
  tournaments: true,
  heroes: true,
  items: true,
  emblems: true,
  spells: true,
};

/** اسم العمود في جدول notification_prefs لكل نوع. */
const KIND_TO_COLUMN: Record<NotificationKind, string> = {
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
  // الفلترة بتحصل على السيرفر قبل الإرسال، فلازم التفضيلات تكون في الداتابيز
  // كمان — مش على الجهاز بس. لو المستخدم مش مسجّل دخول بنكمّل عادي.
  void syncNotificationPrefsToServer(prefs);
}

/** يرفع التفضيلات لجدول notification_prefs (upsert على user_id). */
export async function syncNotificationPrefsToServer(prefs: NotificationPrefs): Promise<void> {
  try {
    const { data } = await supabase.auth.getUser();
    const userId = data?.user?.id;
    if (!userId) return;
    const row: Record<string, unknown> = { user_id: userId };
    (Object.keys(KIND_TO_COLUMN) as NotificationKind[]).forEach((kind) => {
      row[KIND_TO_COLUMN[kind]] = prefs[kind] !== false;
    });
    await supabase.from("notification_prefs").upsert(row, { onConflict: "user_id" });
  } catch {
    // الشبكة أو الصلاحيات — التفضيل المحلي بيشتغل برضه، والمزامنة بتتعاد
    // في المرة الجاية اللي بيحفظ فيها.
  }
}

/** يقرا التفضيلات من السيرفر (لو موجودة) ويدمجها مع المحلي. */
export async function loadNotificationPrefsFromServer(): Promise<NotificationPrefs | null> {
  try {
    const { data } = await supabase.auth.getUser();
    const userId = data?.user?.id;
    if (!userId) return null;
    const { data: row } = await supabase
      .from("notification_prefs")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (!row) return null;
    const result = { ...DEFAULT_NOTIFICATION_PREFS };
    (Object.keys(KIND_TO_COLUMN) as NotificationKind[]).forEach((kind) => {
      const value = (row as Record<string, unknown>)[KIND_TO_COLUMN[kind]];
      if (typeof value === "boolean") result[kind] = value;
    });
    return result;
  } catch {
    return null;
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
