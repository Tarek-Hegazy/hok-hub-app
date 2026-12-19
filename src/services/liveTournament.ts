// src/services/liveTournament.ts
//
// صف البطولة المباشرة اللي بيكتبه البوت: صف واحد بس، is_live بتتحول true لما
// البث يبدأ وfalse لما يخلص. القراءة هنا هي المصدر الوحيد للكارت والإشعار
// وشاشة التفاصيل، فمفيش شاشة بتقرأ الجدول لوحدها.

import { supabase } from "../lib/supabaseClient";
import { toLatinDigits } from "../lib/format";

export interface LiveTournament {
  id?: string;
  is_live: boolean;
  video_id: string | null;
  title: string | null;
  tournament_name: string | null;
  started_at: string | null;
  last_checked_at: string | null;
}

const SELECT = "id,is_live,video_id,title,tournament_name,started_at,last_checked_at";

/**
 * بيرجع البطولة اللايف دلوقتي، أو null لو مفيش بث شغال.
 * أي خطأ (الجدول لسه مش موجود مثلًا) بيتعامل كـ«مفيش بث» عشان الرئيسية
 * تفضل زي ما هي بدل ما تطلع رسالة خطأ.
 */
export async function fetchLiveTournament(): Promise<LiveTournament | null> {
  try {
    const { data, error } = await supabase
      .from("live_tournament")
      .select(SELECT)
      .eq("is_live", true)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as LiveTournament;
    if (!row.is_live) return null;
    return row;
  } catch {
    return null;
  }
}

/**
 * نفس الاستعلام بس **بيرمي** لو حصل خطأ بدل ما يرجّع null.
 * شاشة تفاصيل البطولة محتاجة تفرّق بين «مفيش بث» و«الطلب فشل» — الرئيسية
 * بتفضل على النسخة اللي فوق عشان ما تقعش لو الجدول مش موجود.
 */
export async function fetchLiveTournamentStrict(): Promise<LiveTournament | null> {
  const { data, error } = await supabase
    .from("live_tournament")
    .select(SELECT)
    .eq("is_live", true)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as LiveTournament;
  return row.is_live ? row : null;
}

/** وقت البداية بصيغة عربية قصيرة، ولو مش موجود بيرجع null. */
export function formatStartedAt(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return toLatinDigits(
    date.toLocaleString("ar-EG", {
      day: "numeric",
      month: "long",
      hour: "numeric",
      minute: "2-digit",
    }),
  );
}
