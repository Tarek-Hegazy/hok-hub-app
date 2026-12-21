// src/services/appFonts.ts
//
// خطوط التطبيق وقت التشغيل.
//
// الفكرة: الخط النشط بيتسجّل في جدول app_fonts على السيرفر (اسم + رابط ملف +
// is_active). التطبيق بيقرأ الصف المفعّل، وبيحمّل الملف من رابطه تحت نفس أسماء
// العائلة الثابتة اللي كل الستايلات بتستخدمها (AppFont-Regular…). يعني تغيير
// الخط من لوحة الأدمن مش محتاج build ولا أوتا جديدة.
//
// لو التحميل فشل (رابط بايظ، نت مقطوع) بنرجع للخط المدمج (Tajawal) من غير ما
// التطبيق يقف.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Font from "expo-font";
import { supabase } from "../lib/supabaseClient";

const ACTIVE_KEY = "appFont.activeUrl";

export interface AppFontRow {
  id: number;
  name: string;
  regular_url: string;
  bold_url: string | null;
  is_active: boolean;
  created_at: string;
}

const SELECT = "id,name,regular_url,bold_url,is_active,created_at";

/** كل الخطوط المرفوعة، الأحدث الأول. */
export async function listAppFonts(): Promise<AppFontRow[]> {
  const { data, error } = await supabase
    .from("app_fonts")
    .select(SELECT)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as AppFontRow[];
}

/** الخط المفعّل دلوقتي، أو null لو مفيش (يعني المدمج). */
export async function fetchActiveAppFont(): Promise<AppFontRow | null> {
  const { data, error } = await supabase
    .from("app_fonts")
    .select(SELECT)
    .eq("is_active", true)
    .maybeSingle();
  if (error) return null;
  return (data ?? null) as AppFontRow | null;
}

/** إضافة خط جديد بالاسم ورابط الملف. */
export async function addAppFont(name: string, regularUrl: string, boldUrl?: string | null) {
  const { error } = await supabase.from("app_fonts").insert({
    name: name.trim(),
    regular_url: regularUrl.trim(),
    bold_url: boldUrl?.trim() || null,
    is_active: false,
  });
  if (error) throw error;
}

/** تفعيل خط واحد بس — الباقي بيتقفل. */
export async function activateAppFont(id: number) {
  const { error: clearError } = await supabase
    .from("app_fonts")
    .update({ is_active: false })
    .eq("is_active", true);
  if (clearError) throw clearError;
  const { error } = await supabase.from("app_fonts").update({ is_active: true }).eq("id", id);
  if (error) throw error;
  await AsyncStorage.removeItem(ACTIVE_KEY);
}

/** الرجوع للخط المدمج. */
export async function deactivateAppFonts() {
  const { error } = await supabase.from("app_fonts").update({ is_active: false }).eq("is_active", true);
  if (error) throw error;
  await AsyncStorage.removeItem(ACTIVE_KEY);
}

export async function deleteAppFont(id: number) {
  const { error } = await supabase.from("app_fonts").delete().eq("id", id);
  if (error) throw error;
}

interface LoadArgs {
  /** أسماء العائلة الثابتة اللي الستايلات بتستخدمها. */
  families: { regular: string; medium: string; semibold: string; bold: string };
  /** الخطوط المدمجة اللي بنرجع لها لو مفيش خط مرفوع أو فشل تحميله. */
  bundled: Record<string, number>;
  /** أي خطوط إضافية مربوطة بأسماء تانية (زي Orbitron في البروفايل). */
  aliases?: Record<string, number>;
}

/**
 * بيحمّل الخط النشط تحت الأسماء الثابتة.
 * - أول حاجة: الرابط المحفوظ من تشغيل سابق (تحميل محلي سريع، مفيش انتظار نت).
 * - لو مفيش: الخط المدمج.
 * - وفي الخلفية: بيسأل السيرفر ويحفظ الرابط الجديد للتشغيل الجاي.
 */
export async function loadAppFont({ families, bundled, aliases }: LoadArgs): Promise<void> {
  const cachedUrl = await AsyncStorage.getItem(ACTIVE_KEY);

  if (cachedUrl) {
    try {
      await Font.loadAsync({
        [families.regular]: { uri: cachedUrl },
        [families.medium]: { uri: cachedUrl },
        [families.semibold]: { uri: cachedUrl },
        [families.bold]: { uri: cachedUrl },
      });
    } catch {
      await AsyncStorage.removeItem(ACTIVE_KEY);
      await loadBundled(families, bundled, aliases);
    }
  } else {
    await loadBundled(families, bundled, aliases);
  }

  // تحديث الخلفية: لو الأدمن غيّر الخط، بنحفظه للتشغيل الجاي. مش بنستنى النت
  // في الإقلاع عشان الفتحة ما تبطأش.
  void (async () => {
    try {
      const active = await fetchActiveAppFont();
      const nextUrl = active?.regular_url ?? null;
      if (nextUrl !== cachedUrl) {
        if (nextUrl) await AsyncStorage.setItem(ACTIVE_KEY, nextUrl);
        else await AsyncStorage.removeItem(ACTIVE_KEY);
      }
    } catch {
      // نت مقطوع: نكمل بالخط اللي عندنا.
    }
  })();
}

async function loadBundled(
  families: LoadArgs["families"],
  bundled: Record<string, number>,
  aliases?: Record<string, number>,
) {
  await Font.loadAsync({
    [families.regular]: bundled.regular,
    [families.medium]: bundled.medium,
    [families.semibold]: bundled.semibold,
    [families.bold]: bundled.bold,
    ...(aliases ?? {}),
  });
}
