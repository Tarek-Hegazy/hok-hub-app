// src/services/blocks.ts
//
// حظر المستخدمين: كل مستخدم يقدر يحظر عضو تاني. الحظر بيتخزن في جدول
// blocked_users على السيرفر (مش محلي)، والسياسات هناك بتمنع أي حد يعدل حظر
// حد تاني. الشاشات بتقرا من الكاش ده عشان تفلتر المحتوى.

import { supabase } from "../lib/supabaseClient";

export interface BlockedUser {
  blocked_id: string;
  username: string | null;
  avatar_url: string | null;
  account_type: string | null;
  created_at: string;
}

/** قايمة المحظورين للمستخدم الحالي (بالأسماء) — من دالة على السيرفر. */
export async function fetchBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await supabase.rpc("my_blocked_users");
  if (error || !data) return [];
  return (data as BlockedUser[]) ?? [];
}

/** IDs المحظورين بس — للفلترة في الشات والمنشورات. */
export async function fetchBlockedIds(): Promise<string[]> {
  const { data, error } = await supabase
    .from("blocked_users")
    .select("blocked_id");
  if (error || !data) return [];
  return (data as { blocked_id: string }[]).map((row) => row.blocked_id);
}

export async function blockUser(blockedId: string): Promise<string | null> {
  const { data: session } = await supabase.auth.getUser();
  const me = session?.user?.id;
  if (!me) return "لازم تكون مسجل دخول";
  if (me === blockedId) return "لا يمكنك حظر نفسك";
  const { error } = await supabase
    .from("blocked_users")
    .upsert({ blocker_id: me, blocked_id: blockedId }, { onConflict: "blocker_id,blocked_id" });
  return error ? error.message : null;
}

export async function unblockUser(blockedId: string): Promise<string | null> {
  const { data: session } = await supabase.auth.getUser();
  const me = session?.user?.id;
  if (!me) return "لازم تكون مسجل دخول";
  const { error } = await supabase
    .from("blocked_users")
    .delete()
    .eq("blocker_id", me)
    .eq("blocked_id", blockedId);
  return error ? error.message : null;
}

// كاش بسيط في الرام: الشاشات بتقرا منه وتتحدث لما يحصل حظر أو إرجاع.
let cached: Set<string> = new Set();
const listeners = new Set<() => void>();

export const getBlockedIdSet = (): Set<string> => cached;

export const subscribeBlocks = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const notify = () => {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // مستمع واقع مايوقفش الباقي
    }
  });
};

export async function refreshBlockedIds(): Promise<Set<string>> {
  const ids = await fetchBlockedIds();
  cached = new Set(ids);
  notify();
  return cached;
}

export async function block(blockedId: string): Promise<string | null> {
  const error = await blockUser(blockedId);
  if (!error) {
    cached.add(blockedId);
    notify();
  }
  return error;
}

export async function unblock(blockedId: string): Promise<string | null> {
  const error = await unblockUser(blockedId);
  if (!error) {
    cached.delete(blockedId);
    notify();
  }
  return error;
}
