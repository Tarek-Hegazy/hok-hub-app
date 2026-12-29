import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { supabase } from "../lib/supabaseClient";
import { store } from "../store/store";
import { ensureProfiles, selectProfileRow } from "../store/slices/profilesSlice";
import { CommunityAuthor } from "../constants/communityRoles";
import { getProfileBackgroundId } from "../constants/profileBackgrounds";

// صف الحدث وصف الاشتراك جايين من سوبابيز من غير types مولّدة: بنوصّف
// الحقول اللي بنقراها والباقي بيفضل في الكائن زي ما هو.
type EventRow = CommunityEvent & { id: string; created_by: string };
type EntryRow = CommunityEventEntry & { id: string; event_id: string; user_id: string };

export interface CommunityEvent {
  id: string;
  created_by: string;
  title: string;
  description: string;
  event_label: string;
  image_url: string | null;
  stream_url: string | null;
  /** وجهة زرار جوه البوست (زي EquipmentDetail?itemId=...). */
  link_destination?: string | null;
  /** نقاط قصيرة بتتعرض كنقاط تحت العنوان. */
  bullets?: string[] | null;
  /** شارة البوست الحرة (جديد / موسمي …) — مش «إعلان رسمي». */
  badge_label?: string | null;
  allow_comments: boolean;
  views_count: number;
  expires_at: string | null;
  mode: "announcement" | "single_entry";
  is_active: boolean;
  is_pinned?: boolean | null;
  is_official?: boolean | null;
  is_hidden?: boolean | null;
  created_at: string;
  updated_at: string;
  creator: CommunityAuthor | null;
  entries: CommunityEventEntry[];
}

export interface CommunityEventEntry {
  id: string;
  event_id: string;
  user_id: string;
  code_or_text: string;
  note: string | null;
  created_at: string;
  updated_at: string;
  author: CommunityAuthor | null;
}

export interface CommunityEventInput {
  title: string;
  description: string;
  event_label: string;
  bullets?: string[] | null;
  badge_label?: string | null;
  image_url: string | null;
  stream_url: string | null;
  allow_comments: boolean;
  expires_at: string | null;
}

const VIEWER_KEY_STORAGE = "hokhub:community-event-viewer-key";

import { userErrorMessage } from "../lib/userMessages";

export function formatCommunityError(error: unknown): string {
  // التفاصيل التقنية (كود Postgres، الرسالة الأصلية، الـdetails) بتتكتب في
  // الكونسول وسجل الأخطاء — اللي المستخدم بيشوفه جملة عربية بس.
  const value = error && typeof error === "object" ? (error as Record<string, unknown>) : {};
  const code = typeof value.code === "string" ? value.code : "";
  const message = rawMessageOf(error);
  if (message || code) {
    console.warn("[community] request failed:", code || "-", message || "-");
  }
  return userErrorMessage(error, "تعذر تحميل الأحداث — حاول مرة أخرى");
}

function rawMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message ?? "";
  const value = error && typeof error === "object" ? (error as Record<string, unknown>) : {};
  return typeof value.message === "string" ? value.message : "";
}

async function getViewerKey(): Promise<string> {
  const stored = await AsyncStorage.getItem(VIEWER_KEY_STORAGE);
  if (stored) return stored;
  const key = Crypto.randomUUID();
  await AsyncStorage.setItem(VIEWER_KEY_STORAGE, key);
  return key;
}

/**
 * بيانات كتّاب الأحداث.
 *
 * مفيش أي طلب هنا غير لصفوف البروفايل الناقصة في المخزن المشترك. الرتب
 * والأبطال بيتقروا من مخازنهم المحلية (ranks/heroes) من غير أي طلب — قبل كده
 * كانت كل صفحة أحداث بتنزّل 121 بطل كاملين عشان اسم بطل واحد، وده اتشال خالص.
 */
async function hydrateAuthors(ids: string[]): Promise<Map<string, CommunityAuthor>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  try {
    await store.dispatch(ensureProfiles(unique)).unwrap();
  } catch {
    // فشل قراءة (شبكة مثلًا): بنكمّل باللي في المخزن، والأحداث بتتعرض عادي.
  }
  const state = store.getState();
  // الرتب والأبطال من المخزن: مفيش أي طلب، ولو مش موجودين بيظهر من غيرهم.
  const rankById = new Map<
    string,
    {
      id: string;
      name_ar: string;
      name_en: string;
      badge_url: string | null;
      tier_order: number;
      accent_color: string;
    }
  >(state.ranks.items.map((rank) => [String(rank.id), rank]));
  const heroById = new Map<string, { id: string; name?: { ar?: string; en?: string } }>(
    state.heroes.data.map((hero) => [String(hero.id), hero]),
  );
  const result = new Map<string, CommunityAuthor>();
  for (const id of unique) {
    const row = selectProfileRow(state, id);
    if (!row) continue;
    const heroId = (row.tags as { main_hero_id?: string | null } | null | undefined)?.main_hero_id;
    const rank = row.highest_rank_id ? rankById.get(String(row.highest_rank_id)) : null;
    const hero = heroId ? heroById.get(String(heroId)) : null;
    result.set(String(row.id), {
      id: String(row.id),
      username: row.username ?? "عضو",
      avatar_url: row.avatar_url ?? null,
      active_background_id: getProfileBackgroundId(
        typeof row.active_background_id === "string" ? row.active_background_id : null,
      ),
      account_type: row.account_type ?? null,
      short_id: row.short_id ?? null,
      tags: (row.tags as CommunityAuthor["tags"]) ?? null,
      highest_rank_id: row.highest_rank_id ?? null,
      rank: rank ? { ...rank } : null,
      favorite_hero: hero ? { id: String(hero.id), name: hero.name } : null,
    });
  }
  return result;
}

export async function fetchCommunityEvents(
  archived = false,
  page = 0,
  pageSize = 20,
): Promise<CommunityEvent[]> {
  const now = new Date().toISOString();
  // المخفي مش بيظهر لحد (والفلتر ده احتياطي فوق RLS)، والمثبّت فوق الجديد.
  const { data, error } = await supabase
    .from("community_events")
    .select("*")
    .eq("is_active", !archived)
    .or(`expires_at.is.null,expires_at.gt.${now}`)
    .filter("is_hidden", "not.is", true)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    // صفحة واحدة كل مرة: قبل كده كانت بترجع كل الأحداث + كل المشاركات + كل
    // الكتّاب في طلب واحد، وده بيكبر للأبد. الصفحة ٢٠ حدث، والشاشة بتطلب
    // اللي بعدها لما توصل لآخر القايمة.
    .range(page * pageSize, page * pageSize + pageSize - 1);
  if (error) throw error;
  const events = (data ?? []) as EventRow[];
  const eventIds = events.map((event) => String(event.id));
  const { data: entryData, error: entryError } = eventIds.length
    ? await supabase
        .from("community_event_entries")
        .select("*")
        .in("event_id", eventIds)
        .order("created_at", { ascending: true })
    : { data: [], error: null };
  if (entryError) throw entryError;
  const entries = (entryData ?? []) as EntryRow[];
  const authors = await hydrateAuthors([
    ...events.map((event) => String(event.created_by)),
    ...entries.map((entry) => String(entry.user_id)),
  ]);
  const entriesByEvent = new Map<string, CommunityEventEntry[]>();
  for (const entry of entries) {
    const list = entriesByEvent.get(String(entry.event_id)) ?? [];
    list.push({
      ...entry,
      author: authors.get(String(entry.user_id)) ?? null,
    } as CommunityEventEntry);
    entriesByEvent.set(String(entry.event_id), list);
  }
  return events.map((event) => ({
    ...event,
    event_label: String(event.event_label ?? "حدث"),
    allow_comments: event.allow_comments !== false,
    stream_url: typeof event.stream_url === "string" ? event.stream_url : null,
    views_count: Number(event.views_count) || 0,
    is_pinned: event.is_pinned === true,
    is_official: event.is_official === true,
    is_hidden: event.is_hidden === true,
    expires_at: typeof event.expires_at === "string" ? event.expires_at : null,
    creator: authors.get(String(event.created_by)) ?? null,
    entries: entriesByEvent.get(String(event.id)) ?? [],
  })) as CommunityEvent[];
}

export async function createCommunityEvent(
  input: CommunityEventInput,
  creatorId: string,
): Promise<CommunityEvent> {
  const { data, error } = await supabase
    .from("community_events")
    .insert({ ...input, created_by: creatorId, mode: "single_entry" })
    .select("*")
    .single();
  if (error) throw error;
  return { ...data, creator: null, entries: [] } as CommunityEvent;
}

export async function updateCommunityEvent(
  eventId: string,
  input: CommunityEventInput,
): Promise<void> {
  const { data: previous, error: fetchError } = await supabase
    .from("community_events")
    .select("image_url")
    .eq("id", eventId)
    .single();
  if (fetchError) throw fetchError;
  const { error } = await supabase.from("community_events").update(input).eq("id", eventId);
  if (error) throw error;
  if (previous.image_url && previous.image_url !== input.image_url)
    await removeEventBanner(previous.image_url);
}

/**
 * تعديل نص البوست فقط (عنوان/وصف/لصيقة) من لوحة الأدمن. نفس صف
 * community_events اللي شاشة المجتمع بتقرا منه، فالحفظ بيبان على طول.
 */
export async function updateCommunityEventText(
  eventId: string,
  patch: { title: string; description: string; event_label: string },
): Promise<void> {
  const { error } = await supabase
    .from("community_events")
    .update({
      title: patch.title.trim(),
      description: patch.description.trim(),
      event_label: patch.event_label.trim(),
    })
    .eq("id", eventId);
  if (error) throw error;
}

export async function setCommunityEventActive(eventId: string, isActive: boolean): Promise<void> {
  const { error } = await supabase
    .from("community_events")
    .update({ is_active: isActive })
    .eq("id", eventId);
  if (error) throw error;
}

export async function deleteCommunityEvent(eventId: string): Promise<void> {
  const { data: event, error: fetchError } = await supabase
    .from("community_events")
    .select("image_url")
    .eq("id", eventId)
    .single();
  if (fetchError) throw fetchError;
  await removeEventBanner(event.image_url);
  const { error } = await supabase.from("community_events").delete().eq("id", eventId);
  if (error) throw error;
}

function getCommunityPostObjectPath(imageUrl: string | null): string | null {
  if (!imageUrl) return null;
  try {
    const pathname = new URL(imageUrl).pathname;
    const marker = "/storage/v1/object/public/community-posts/";
    const markerIndex = pathname.indexOf(marker);
    if (markerIndex < 0) return null;
    return (
      pathname
        .slice(markerIndex + marker.length)
        .split("/")
        .map(decodeURIComponent)
        .join("/") || null
    );
  } catch {
    return null;
  }
}

async function removeEventBanner(imageUrl: string | null): Promise<void> {
  const path = getCommunityPostObjectPath(imageUrl);
  if (!path) return;
  const { error } = await supabase.storage.from("community-posts").remove([path]);
  if (error) throw new Error(`تعذر حذف صورة الحدث (${path}): ${error.message}`);
}

export async function cleanupExpiredCommunityEvents(): Promise<{
  deleted: number;
  failures: string[];
}> {
  const { data, error } = await supabase
    .from("community_events")
    .select("id,image_url")
    .not("expires_at", "is", null)
    .lte("expires_at", new Date().toISOString());
  if (error) throw error;
  let deleted = 0;
  const failures: string[] = [];
  for (const event of data ?? []) {
    try {
      await removeEventBanner(event.image_url);
      const { error: deleteError } = await supabase
        .from("community_events")
        .delete()
        .eq("id", event.id);
      if (deleteError) throw deleteError;
      deleted += 1;
    } catch (cleanupError) {
      failures.push(
        `${event.id}: ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`,
      );
    }
  }
  return { deleted, failures };
}

export async function upsertMyCommunityEventEntry(
  eventId: string,
  userId: string,
  replyText: string,
): Promise<void> {
  const { error } = await supabase.from("community_event_entries").upsert(
    {
      event_id: eventId,
      user_id: userId,
      code_or_text: replyText,
    },
    { onConflict: "event_id,user_id" },
  );
  if (error) {
    throw new Error(formatCommunityError(error));
  }
}

export async function deleteCommunityEventEntry(entryId: string): Promise<void> {
  const { error } = await supabase.from("community_event_entries").delete().eq("id", entryId);
  if (error) throw new Error(formatCommunityError(error));
}

export async function recordCommunityEventView(eventId: string): Promise<number> {
  const viewerKey = await getViewerKey();
  const { data, error } = await supabase.rpc("record_community_event_view", {
    p_event_id: eventId,
    p_viewer_key: viewerKey,
  });
  if (error) throw error;
  return typeof data === "number"
    ? data
    : Number((data as { views_count?: number } | null)?.views_count ?? 0);
}

export async function uploadEventImage(uri: string, userId: string): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  const path = `${userId}/${Date.now()}.jpg`;
  const { data, error } = await supabase.storage.from("community-posts").upload(path, blob, {
    contentType: blob.type || "image/jpeg",
    upsert: false,
  });
  if (error) throw error;
  return supabase.storage.from("community-posts").getPublicUrl(data.path).data.publicUrl;
}

/** إدارة البوستات من لوحة الأدمن: تثبيت، إعلان رسمي، إخفاء، وإيقاف (حذف ناعم). */
export async function setCommunityEventFlag(
  eventId: string,
  flags: { is_pinned?: boolean; is_official?: boolean; is_hidden?: boolean; is_active?: boolean },
): Promise<void> {
  const { error } = await supabase
    .from("community_events")
    .update({ ...flags, updated_at: new Date().toISOString() })
    .eq("id", eventId);
  if (error) throw error;
}
