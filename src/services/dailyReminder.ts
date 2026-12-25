// src/services/dailyReminder.ts
//
// تذكير يومي محلي: بيختار رسالة من مكتبة src/data/notifications-words.json،
// ويجدول إشعار واحد بس في اليوم في وقت عشوائي من نوافذ طارق (٩–١١، ١–٤،
// ٦–٧:٣٠، ٩–١١ بتوقيت الجهاز). الرسائل جوه التطبيق مش على السيرفر، فالتذكير
// بيوصل من غير نت.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

import words from "../data/notifications-words.json";
import { loadNotificationPrefs, type NotificationPrefs } from "../lib/notificationPrefs";

const STATE_KEY = "hok-daily-reminder:v1";
/** قناة أندرويد للإشعار المحلي. */
const CHANNEL_ID = "daily-reminder";

/** نوافذ الإرسال بتوقيت الجهاز: [من، لـ) بالساعات. */
const WINDOWS: Array<[number, number]> = [
  [9, 11],
  [13, 16],
  [18, 19.5],
  [21, 23],
];

type PickKind = "hero" | "item" | "arcana" | "spell";

interface WordMessage {
  id: string;
  title: string;
  body: string;
  route: string;
  kind?: string;
  needsPick?: PickKind;
}

interface WordSection {
  label: string;
  kind: string;
  messages: WordMessage[];
}

interface ReminderState {
  lastSection?: string;
  scheduledFor?: string;
  scheduledId?: string;
  messageId?: string;
}

export interface PickCandidate {
  id: string;
  name: string;
}

interface PickSource {
  heroes: PickCandidate[];
  items: PickCandidate[];
  arcana?: PickCandidate[];
  spells?: PickCandidate[];
}

const SECTIONS = words.sections as unknown as Record<string, WordSection>;

function randomOf<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

async function readState(): Promise<ReminderState> {
  try {
    const raw = await AsyncStorage.getItem(STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ReminderState;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeState(next: ReminderState): Promise<void> {
  try {
    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(next));
  } catch {
    // فشل الحفظ مش قاتل: أسوأ حاجة إشعار زيادة.
  }
}

/** القسم مسموح لو نوعه مفتوح في التفضيلات (الافتراضي: مفتوح). */
function sectionAllowed(section: WordSection, prefs: NotificationPrefs): boolean {
  const kind = section.kind as keyof NotificationPrefs;
  return prefs[kind] !== false;
}

/** يستبدل {hero} / {item} / {arcana} / {spell} بالاسم الحقيقي. */
function fillPlaceholders(text: string, name: string): string {
  return text.replace(/\{(hero|item|arcana|spell)\}/gi, name);
}

/**
 * الرسالة محتاجة اختيار لو عليها needsPick، أو لو فيها placeholder من غير
 * ما يتحدد لها نوع (في رسائل في المكتبة فيها {hero} من غير needsPick).
 */
function pickKindOf(message: WordMessage): PickKind | null {
  if (message.needsPick) return message.needsPick;
  const text = `${message.title} ${message.body}`;
  if (/\{hero\}/i.test(text)) return "hero";
  if (/\{item\}/i.test(text)) return "item";
  if (/\{arcana\}/i.test(text)) return "arcana";
  if (/\{spell\}/i.test(text)) return "spell";
  return null;
}

/** أول وقت متاح من النوافذ: النهاردة لو لسه فيه نافذة، وإلا بكرة. */
function nextSlot(now: Date): Date {
  for (const [from, to] of WINDOWS) {
    const startMinutes = Math.round(from * 60);
    const endMinutes = Math.round(to * 60);
    const candidate = new Date(now);
    candidate.setHours(0, 0, 0, 0);
    const randomMinute = startMinutes + Math.round(Math.random() * (endMinutes - startMinutes - 1));
    candidate.setMinutes(randomMinute);
    if (candidate.getTime() > now.getTime() + 60 * 1000) return candidate;
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const [from, to] = WINDOWS[0];
  const minute = Math.round(from * 60 + Math.random() * (to * 60 - from * 60 - 1));
  tomorrow.setMinutes(minute);
  return tomorrow;
}

interface Choice {
  sectionKey: string;
  message: WordMessage;
  picked?: PickCandidate;
  pickKind?: PickKind;
}

/** يختار رسالة واحدة. بيرجع null لو كل الأقسام مقفولة في التفضيلات. */
function chooseMessage(
  prefs: NotificationPrefs,
  lastSection: string | undefined,
  picks: PickSource,
): Choice | null {
  const open = Object.entries(SECTIONS).filter(([, section]) => sectionAllowed(section, prefs));
  if (!open.length) return null;

  // مش نفس القسم يومين ورا بعض؛ لو مفيش غير قسم واحد بنسمح بيه.
  const fresh = open.filter(([key]) => key !== lastSection);
  const pool = fresh.length ? fresh : open;

  const [key, section] = randomOf(pool);
  const message = randomOf(section.messages);

  const needed = pickKindOf(message);
  if (!needed) return { sectionKey: key, message };

  const list =
    needed === "hero"
      ? picks.heroes
      : needed === "item"
        ? picks.items
        : needed === "arcana"
          ? (picks.arcana ?? [])
          : (picks.spells ?? []);
  if (list.length) {
    return { sectionKey: key, message, picked: randomOf(list), pickKind: needed };
  }

  // مفيش داتا للاختيار: نروح لقسم مش محتاج اختيار (الافتراضي أولًا).
  const simple = open.filter(([, item]) => item.messages.every((entry) => !pickKindOf(entry)));
  const fallback: [string, WordSection] | null =
    SECTIONS.default && sectionAllowed(SECTIONS.default, prefs)
      ? ["default", SECTIONS.default]
      : simple.length
        ? randomOf(simple)
        : null;
  if (!fallback) return null;

  const [fallbackKey, fallbackSection] = fallback;
  const plain = fallbackSection.messages.filter((entry) => !pickKindOf(entry));
  if (!plain.length) return null;
  return { sectionKey: fallbackKey, message: randomOf(plain) };
}

/**
 * يضمن إن في إشعار محلي مجدول للفترة الجاية. بيتنادى عند فتح التطبيق؛
 * لو في إشعار لسه ما جاءش بيسيب زي ما هو.
 */
export async function scheduleDailyReminder(picks: PickSource): Promise<string | null> {
  if (Platform.OS === "web") return null;

  try {
    const state = await readState();
    const now = new Date();
    if (state.scheduledFor) {
      const scheduled = new Date(state.scheduledFor);
      if (scheduled.getTime() > now.getTime()) return state.scheduledFor;
    }

    const prefs = await loadNotificationPrefs();
    const choice = chooseMessage(prefs, state.lastSection, picks);
    if (!choice) return null;

    const { sectionKey, message, picked, pickKind } = choice;
    const when = nextSlot(now);

    const name = picked?.name ?? "";
    const title = fillPlaceholders(message.title, name);
    const body = fillPlaceholders(message.body, name);

    // معرّف العنصر بيفتح صفحته على طول لو الرسالة كانت محتاجة اختيار.
    const route =
      picked && pickKind === "hero"
        ? `hero/${picked.id}`
        : picked && pickKind === "item"
          ? `item/${picked.id}`
          : picked && pickKind === "arcana"
            ? "EmblemsList"
            : picked && pickKind === "spell"
              ? "SpellsList"
              : message.route;

    // أندرويد ٨+ مش بيعرض إشعار من غير قناة. بنعمل قناة خاصة بالتذكير اليومي
    // مرة واحدة، وبنمررها في التريجر.
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "التذكير اليومي",
        importance: Notifications.AndroidImportance.DEFAULT,
      }).catch(() => undefined);
    }

    if (state.scheduledId) {
      await Notifications.cancelScheduledNotificationAsync(state.scheduledId).catch(
        () => undefined,
      );
    }

    const scheduledId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: "default",
        data: { route },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: when,
        channelId: CHANNEL_ID,
      },
    });

    await writeState({
      lastSection: sectionKey,
      scheduledFor: when.toISOString(),
      scheduledId,
      messageId: message.id,
    });

    return when.toISOString();
  } catch {
    // أي فشل في الجدولة مش قاتل — التطبيق بيفتح عادي.
    return null;
  }
}

/** للتحقق: بيرجع الرسالة اللي هتتبعت من غير ما يجدولها. */
export function previewDailyReminder(
  prefs: NotificationPrefs,
  lastSection: string | undefined,
  picks: PickSource,
): {
  id: string;
  title: string;
  body: string;
  route: string;
  section?: string;
  when: string;
} | null {
  const choice = chooseMessage(prefs, lastSection, picks);
  if (!choice) return null;
  const { sectionKey, message, picked } = choice;
  const name = picked?.name ?? "";
  return {
    id: message.id,
    title: fillPlaceholders(message.title, name),
    body: fillPlaceholders(message.body, name),
    route: message.route,
    section: sectionKey,
    when: nextSlot(new Date()).toISOString(),
  };
}

export const DAILY_REMINDER_WINDOWS = WINDOWS;
