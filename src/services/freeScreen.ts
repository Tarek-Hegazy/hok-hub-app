// بلوكات «الشاشة الحرّة»: الأدمن هو اللي بيكتبها ويرتّبها ويخفيها، والشاشة
// بتعرض الجدول زي ما هو. القراءة هنا للشاشة العامة (الظاهر بس)، والكتابة
// بتحصل من شاشة الأدمن.

import { supabase } from "../lib/supabaseClient";
import { refreshVersionedCache } from "../lib/datasetVersion";
import { CACHE_KEYS } from "../lib/offlineCache";

export type FreeBlockKind = "image" | "text" | "badge" | "button";

export interface FreeBlock {
  id: string;
  kind: FreeBlockKind;
  title: string | null;
  body: string | null;
  image_url: string | null;
  link_url: string | null;
  sort_order: number;
  is_visible: boolean;
  created_at?: string;
  updated_at?: string;
}

export const BLOCK_KIND_LABELS: Record<FreeBlockKind, string> = {
  image: "صورة",
  text: "نص",
  badge: "شارة",
  button: "زرار بلينك",
};

const SELECT = "id,kind,title,body,image_url,link_url,sort_order,is_visible,created_at,updated_at";

/** البلوكات الظاهرة بالترتيب. أي خطأ (الجدول لسه مش موجود) = شاشة فاضية. */
export async function fetchFreeBlocks(): Promise<FreeBlock[]> {
  // بالإصدار: البلوكات الظاهرة بتتنزّل مرة وبتتخزن، ومابتتقراش تاني إلا لو
  // نسخة الجدول اتغيّرت (كانت بتتنزّل كاملة في كل فتحة).
  const { rows } = await refreshVersionedCache<FreeBlock>({
    key: CACHE_KEYS.freeBlocks,
    table: "free_screen_blocks",
    visibleOnly: true,
    fetchRows: async () => {
      const { data, error } = await supabase
        .from("free_screen_blocks")
        .select(SELECT)
        .eq("is_visible", true)
        .order("sort_order", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as FreeBlock[];
    },
  });
  return rows;
}

/** كل البلوكات للأدمن، الظاهر والمخفي. */
export async function fetchAllFreeBlocks(): Promise<FreeBlock[]> {
  const { data, error } = await supabase
    .from("free_screen_blocks")
    .select(SELECT)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as FreeBlock[];
}

export async function saveFreeBlock(draft: Partial<FreeBlock>): Promise<void> {
  const payload = {
    kind: draft.kind ?? "text",
    title: draft.title?.trim() || null,
    body: draft.body?.trim() || null,
    image_url: draft.image_url?.trim() || null,
    link_url: draft.link_url?.trim() || null,
    sort_order: Number(draft.sort_order ?? 0),
    is_visible: draft.is_visible !== false,
    updated_at: new Date().toISOString(),
  };
  const { error } = draft.id
    ? await supabase.from("free_screen_blocks").update(payload).eq("id", draft.id)
    : await supabase.from("free_screen_blocks").insert(payload);
  if (error) throw new Error(error.message);
}

export async function setFreeBlockVisible(id: string, visible: boolean): Promise<void> {
  const { error } = await supabase
    .from("free_screen_blocks")
    .update({ is_visible: visible, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/** تحريك بلوك خطوة لفوق أو تحت بتبديل الترتيب مع اللي جنبه. */
export async function moveFreeBlock(
  blocks: FreeBlock[],
  id: string,
  direction: -1 | 1,
): Promise<void> {
  const index = blocks.findIndex((block) => block.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= blocks.length) return;
  const a = blocks[index];
  const b = blocks[target];
  const { error } = await supabase.from("free_screen_blocks").upsert(
    [
      { id: a.id, sort_order: b.sort_order, updated_at: new Date().toISOString() },
      { id: b.id, sort_order: a.sort_order, updated_at: new Date().toISOString() },
    ],
    { onConflict: "id" },
  );
  if (error) throw new Error(error.message);
}

export async function deleteFreeBlock(id: string): Promise<void> {
  const { error } = await supabase.from("free_screen_blocks").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
