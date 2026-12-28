// src/lib/viewCounters.ts
//
// عدادات المشاهدات على الجهاز، وإرسال واحد في اليوم.
//
// قبل كده كل فتحة شاشة كانت بتعمل طلب كتابة لسوبابيز (`increment_section_view`)
// — طلب لكل شاشة لكل فتحة، وده egress وكتابة مالهاش داعي. دلوقتي:
//   1) العداد بيزيد محليًا (ذاكرة + AsyncStorage) من غير أي شبكة.
//   2) الأرقام بتتبعت مرة واحدة في اليوم، مع طلب «في جديد؟» اليومي نفسه.
//   3) لو النت قطع، الأرقام تفضل على الجهاز وتتبعت في اليوم اللي بعده.
//   4) الأدمن بيقرا كل الأرقام بطلب واحد من جدول section_views.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabaseClient";

const STORAGE_KEY = "hok-cache:view-counters:v1";
const MAX_KEY_LENGTH = 80;
const MAX_DELTA = 100000;
const KEY_PATTERN = /^[a-z0-9_:-]+$/;

type Counters = Record<string, number>;

let pending: Counters = {};
let loaded = false;
let loadPromise: Promise<void> | null = null;
let writeTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

function normalize(key: string): string | null {
  if (!key) return null;
  const clean = key.trim().toLowerCase();
  if (!clean || clean.length > MAX_KEY_LENGTH) return null;
  if (!KEY_PATTERN.test(clean)) return null;
  return clean;
}

async function load(): Promise<void> {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Counters;
        if (parsed && typeof parsed === "object") {
          for (const [key, value] of Object.entries(parsed)) {
            const clean = normalize(key);
            const count = Number(value);
            if (!clean || !Number.isFinite(count) || count <= 0) continue;
            // بنجمع مش بنستبدل: ممكن يكون فيه عدّ اتسجل قبل ما القراءة تخلص.
            pending[clean] = (pending[clean] ?? 0) + Math.min(count, MAX_DELTA);
          }
        }
      }
    } catch {
      // قراءة فاشلة: نبدأ من اللي في الذاكرة.
    }
    loaded = true;
  })();
  return loadPromise;
}

function persistSoon(): void {
  if (writeTimer) return;
  writeTimer = setTimeout(() => {
    writeTimer = null;
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pending)).catch(() => undefined);
  }, 400);
}

/** زوّد عداد شاشة أو أداة على الجهاز. مفيش أي طلب شبكة هنا. */
export function incrementView(key: string): void {
  const clean = normalize(key);
  if (!clean) return;
  pending[clean] = Math.min((pending[clean] ?? 0) + 1, MAX_DELTA);
  if (!loaded) void load();
  persistSoon();
}

/**
 * إرسال العدادات المتراكمة في طلب واحد. بيتنادى مع طلب «في جديد؟» اليومي
 * (مرة واحدة في اليوم)، مش مع كل فتحة شاشة.
 * بترجّع true لو الطابور اتفضّى، وfalse لو فيه حاجة لسه (الشبكة قطعت مثلًا).
 */
export async function flushViewCounters(): Promise<boolean> {
  if (flushing) return false;
  await load();
  const entries = Object.entries(pending).filter(([, count]) => count > 0);
  if (!entries.length) return true;
  flushing = true;
  try {
    const payload: Counters = {};
    for (const [key, count] of entries) payload[key] = Math.min(count, MAX_DELTA);
    const { error } = await supabase.rpc("flush_view_counters", { p_counts: payload });
    if (error) return false;
    // بنشيل اللي اتبعت بس، ونسيب أي زيادة اتسجلت أثناء الطلب نفسه.
    for (const [key, count] of entries) {
      const sent = Math.min(count, MAX_DELTA);
      const left = (pending[key] ?? 0) - sent;
      if (left > 0) pending[key] = left;
      else delete pending[key];
    }
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pending)).catch(() => undefined);
    return true;
  } catch {
    return false;
  } finally {
    flushing = false;
  }
}

/** للاختبارات والتشخيص: الأرقام اللي لسه مااتبعتتش. */
export function pendingViewCounts(): Counters {
  return { ...pending };
}
