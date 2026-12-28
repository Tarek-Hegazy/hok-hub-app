// src/lib/pendingNotificationTap.ts
//
// ضغطة الإشعار بتتحول لوجهة **قبل** ما التطبيق يرسم أي شاشة.
//
// المشكلة اللي الملف ده بيحلها: قراءة الإشعار اللي فتح التطبيق كانت بتحصل
// جوه initializePushNotifications، وده بيتنادى بعد ما الملاح يبقى جاهز
// والجلسة تتقرأ — وبعده كمان طلب صلاحيات الإشعارات وتسجيل توكن الدفع
// (شغل شبكة). فالتطبيق كان بيفتح على الهوم، الكاروسيل يبدأ يحمّل، وبعد ~٣
// ثواني يتنقل لشاشة الإشعار. دلوقتي: بنقرا الإشعار في أول لحظة (قبل أي رسم)،
// وبنسيب شاشة الافتتاح مغطية لحد ما الوجهة تتحدد وتترسم.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabaseClient";
import { notificationsModule } from "./notificationsModule";
import { NotificationTarget } from "./notificationRoutes";
import { NotificationTap, readNotificationTap } from "../services/pushNotifications";

const HANDLED_KEY = "hokhub:handled-notification:v1";
// نفس الإشعار اللي اتعالج قبل كده بيتجاهل لمدة دقيقتين: getLastNotificationResponse
// بيرجّع نفس الضغطة في كل فتحة، ومن غير الحاجز ده التطبيق كان هيفضل يفتح على
// نفس الشاشة كل مرة.
const REPEAT_WINDOW_MS = 120000;

export interface NotificationNotice {
  title: string;
  message: string;
}

export interface ResolvedDestination {
  target: NotificationTarget | null;
  /** رسالة قصيرة للمستخدم لو الوجهة الأصلية مش متاحة. */
  notice?: NotificationNotice;
}

interface NotificationResponseLike {
  notification?: {
    request?: { identifier?: string; content?: { data?: Record<string, unknown> } };
  };
}

let readStarted: Promise<NotificationTap | null> | null = null;
let primedTap: NotificationTap | null | undefined;

async function alreadyHandled(
  identifier: string | undefined,
  windowMs: number = REPEAT_WINDOW_MS,
): Promise<boolean> {
  if (!identifier) return false;
  try {
    const raw = await AsyncStorage.getItem(HANDLED_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { id?: string; at?: number };
    return (
      parsed?.id === identifier &&
      typeof parsed.at === "number" &&
      Date.now() - parsed.at < windowMs
    );
  } catch {
    return false;
  }
}

async function rememberHandled(identifier: string | undefined): Promise<void> {
  if (!identifier) return;
  try {
    await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify({ id: identifier, at: Date.now() }));
  } catch {
    // التخزين مش متاح: أسوأ حالة إننا نفتح نفس الشاشة تاني، مش كارثة.
  }
}

/**
 * بتقرا الإشعار اللي فتح التطبيق مرة واحدة بس. بتتنادى من أول سطر في App.tsx
 * عشان تسبق أي رسم للشاشات.
 */
export function primeNotificationTap(): void {
  if (readStarted) return;
  readStarted = (async () => {
    try {
      const response = (await notificationsModule?.getLastNotificationResponseAsync?.()) as
        | NotificationResponseLike
        | null
        | undefined;
      if (!response) return null;
      const identifier = response.notification?.request?.identifier;
      if (await alreadyHandled(identifier)) return null;
      const tap = readNotificationTap(response);
      if (!tap) return null;
      await rememberHandled(identifier);
      return tap;
    } catch {
      return null;
    }
  })()
    .then((tap) => {
      primedTap = tap;
      return tap;
    })
    .catch(() => {
      primedTap = null;
      return null;
    });
}

/** نتيجة القراءة الأولى (بتستنى لو لسه بتقرا). */
export async function takePrimedTap(): Promise<NotificationTap | null> {
  if (primedTap !== undefined) return primedTap;
  if (!readStarted) primeNotificationTap();
  const tap = await readStarted;
  return tap ?? null;
}

/** زي takePrimedTap بس بتمسح الضغطة بعد ما تاخدها (مرة واحدة). */
export async function consumePrimedTap(): Promise<NotificationTap | null> {
  const tap = await takePrimedTap();
  primedTap = null;
  return tap;
}

// نافذة قصيرة للمستمع الحي: بتمنع التنقل المكرر لما نفس الضغطة توصل للاتنين
// (القراءة الأولى + المستمع) في نفس لحظة الفتح، وبعد ٨ ثواني الضغط على نفس
// الإشعار تاني بيتعامل عادي.
const LIVE_DUPLICATE_WINDOW_MS = 8000;

/** الضغطة دي اتعالجت حالًا؟ (المستمع الحي بيستخدمها عشان مايحصلش تنقل مرتين). */
export async function isTapAlreadyHandled(identifier?: string): Promise<boolean> {
  return alreadyHandled(identifier, LIVE_DUPLICATE_WINDOW_MS);
}

/**
 * بيحوّل الوجهة لوجهة آمنة: لو الإشعار لشات فريق والمستخدم مش عضو (أو الفريق
 * اتحل)، بنروح لأقرب شاشة ليها صلاحية عليها — تاب الفرق — ومعاها سطر مفهوم
 * بدل شاشة ميتة أو شاشة فاضية.
 */
export async function resolveNotificationDestination(
  tap: NotificationTap,
  userId: string | null,
): Promise<ResolvedDestination> {
  const target = tap.target;
  if (!target) return { target: null };

  const teamId =
    target.route === "TeamDetail" ? String(tap.params?.teamId ?? "").trim() : "";

  if (teamId) {
    if (userId) {
      const { data: member } = await supabase
        .from("team_members")
        .select("team_id")
        .eq("team_id", teamId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!member) {
        return {
          target: { kind: "tab", route: "الفرق" },
          notice: {
            title: "لست عضوًا في هذا الفريق",
            message: "هذا الإشعار من فريق لست من أعضائه، لذا المحادثة غير متاحة.",
          },
        };
      }
    }
    const { data: team } = await supabase
      .from("teams")
      .select("id")
      .eq("id", teamId)
      .maybeSingle();
    if (!team) {
      return {
        target: { kind: "tab", route: "الفرق" },
        notice: {
          title: "الفريق غير موجود",
          message: "الفريق الذي جاء منه الإشعار قد حُلّ أو حُذف.",
        },
      };
    }
  }

  return { target };
}

// ── علامة «التنقل الأول خلص» ──────────────────────────────────────────────
// شاشة الافتتاح بتفضل مغطية لحد ما الوجهة تترسم، عشان مفيش فلاش هوم.

let settled = false;
const settleListeners = new Set<() => void>();

export function onInitialNavigationSettled(listener: () => void): () => void {
  if (settled) {
    listener();
    return () => undefined;
  }
  settleListeners.add(listener);
  return () => settleListeners.delete(listener);
}

export function markInitialNavigationSettled(): void {
  if (settled) return;
  settled = true;
  settleListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // أي مستمع بيفشل مايوقفش الباقي.
    }
  });
  settleListeners.clear();
}
